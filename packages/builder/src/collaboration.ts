import { createSessionHistory } from './session-history.js';
import type { HistoryDirection } from './draft-history.js';
import { compareConflict } from './collaboration-conflicts.js';
import type { FormesquisseConflict } from './collaboration-conflicts.js';
import { checkStructure, mergeStructure, sameLayout } from './collaboration-structure.js';
import { isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { documentEndings } from './survey-endings.js';
import { parseSurveyDocument } from './survey-document.js';

export interface FormesquisseSnapshot {
  revision: number;
  document: SurveyObject;
  structure?: string[];
}

export interface FormesquisseOperation {
  id: string;
  baseRevision: number;
  document: SurveyObject;
  structure?: string[];
}

/** The host definitively refused this write. Network failures must use a different error. */
export class FormesquisseWriteDenied extends Error {}

/** One transport per document. Commits must be atomic and idempotent by id. */
export interface FormesquisseTransport {
  read(signal?: AbortSignal): Promise<FormesquisseSnapshot>;
  /** True for an accepted operation (including retries), false for a stale base. */
  commit(operation: FormesquisseOperation, signal?: AbortSignal): Promise<boolean>;
  /** Announce the current revision on stream open, then each committed revision. */
  subscribe?(notify: (revision: number) => void, onError: (error: unknown) => void): () => void;
}

function copyDocument(document: SurveyObject): SurveyObject {
  const json = JSON.stringify(document);
  parseSurveyDocument(json);
  return JSON.parse(json);
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((value, index) => equal(value, b[index]));
  }
  return isSurveyObject(a) && isSurveyObject(b) && Object.keys(a).length === Object.keys(b).length
    && Object.keys(a).every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

function member(object: SurveyObject, key: string) {
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

// Never apply an indexed edit to another field after a move or a rename.
function sameFields(base: unknown[], items: unknown[]) {
  const names = new Set<string>();
  return base.length === items.length && base.every((field, index) => {
    const other = items[index];
    if (!isSurveyObject(field) || typeof field.name !== 'string' || !field.name || names.has(field.name)) return false;
    names.add(field.name);
    return isSurveyObject(other) && field.name === other.name && field.type === other.type;
  });
}

function merge(base: unknown, local: unknown, remote: unknown, path: string[], conflicts: string[][], strict = false): unknown {
  if (equal(local, base) || (!strict && equal(local, remote))) return remote;
  if (equal(remote, base)) return local;
  if (isSurveyObject(base) && isSurveyObject(local) && isSurveyObject(remote)) {
    const entries: [string, unknown][] = [];
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const value = merge(member(base, key), member(local, key), member(remote, key), [...path, key], conflicts, strict);
      if (value !== undefined) entries.push([key, value]);
    }
    return Object.fromEntries(entries);
  }
  if (Array.isArray(base) && Array.isArray(local) && Array.isArray(remote)
    && sameFields(base, local) && sameFields(base, remote)) {
    return base.map((item, index) => merge(item, local[index], remote[index], [...path, String(index)], conflicts, strict));
  }
  conflicts.push(path);
  return remote;
}

export interface FormesquisseRecovery {
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  userId: string;
  documentId: string;
  sessionId: string;
  ttlMs: number;
  /** Fresh host decision, never taken from the draft. */
  canResume: boolean;
  onStatus?: (status: FormesquisseRecoveryStatus) => void;
}

export type FormesquisseRecoveryStatus = 'disabled' | 'empty' | 'stored' | 'unavailable' | 'expired' | 'denied' | 'invalid';

function recoveryKey({ userId, documentId, sessionId, ttlMs }: FormesquisseRecovery) {
  const scope = [userId, documentId, sessionId];
  if (!scope.every(value => typeof value === 'string' && value.trim())
    || !Number.isSafeInteger(ttlMs) || ttlMs <= 0) throw new Error('Paramètres de reprise invalides.');
  return 'formesquisse:1:' + JSON.stringify(scope);
}

export function purgeFormesquisseDraft(options: FormesquisseRecovery) {
  options.storage.removeItem(recoveryKey(options));
}

export function createFormesquisseCollaboration(
  initial: FormesquisseSnapshot, transport: FormesquisseTransport, nextId: () => string = () => crypto.randomUUID(),
  recovery?: FormesquisseRecovery,
) {
  let base = checkedSnapshot(initial);
  let local = base.document;
  let structure = base.structure;
  const changed = () => !equal(local, base.document) || !equal(structure, base.structure);
  let pending: FormesquisseOperation | undefined;
  let refused: SurveyObject | undefined;
  let running: Promise<void> | undefined;
  const conflicts: string[][] = [];
  const history = createSessionHistory((...args) => merge(...args, true), equal);
  let inversion: { direction: HistoryDirection; applied: boolean } | undefined;

  const unresolved = new Map<number, FormesquisseConflict>();
  let serial = 0;
  let resolving: FormesquisseConflict | undefined;

  const key = recovery && recoveryKey(recovery);
  let status: FormesquisseRecoveryStatus = recovery ? 'empty' : 'disabled';
  function report(next: FormesquisseRecoveryStatus) {
    status = next;
    recovery?.onStatus?.(next);
  }

  function clearDraft(reason: FormesquisseRecoveryStatus = 'empty') {
    if (!recovery) return;
    try {
      purgeFormesquisseDraft(recovery);
    } catch {
      return report('unavailable');
    }
    report(reason);
  }

  function checkpoint() {
    if (!recovery || !key || recovery.canResume !== true) return;
    if (!pending && !changed() && !unresolved.size) return clearDraft();
    try {
      recovery.storage.setItem(key, JSON.stringify({
        key, expires: Date.now() + recovery.ttlMs, base, proposal: { document: local, structure },
        pending, inverse: inversion?.direction, conflicts: [...unresolved.values()], resolving: pending ? resolving?.id : undefined,
      }));
    } catch {
      // A previous proposal must not be replayed after a newer write failed.
      return clearDraft('unavailable');
    }
    report('stored');
  }

  function restore() {
    if (!recovery || !key) return;
    if (recovery.canResume !== true) return clearDraft('denied');
    let raw;
    try {
      raw = recovery.storage.getItem(key);
    } catch {
      return report('unavailable');
    }
    if (raw === null) return;
    try {
      const draft = JSON.parse(raw);
      if (draft.key !== key || !Number.isSafeInteger(draft.expires)) throw new Error();
      if (draft.expires <= Date.now()) return clearDraft('expired');
      const saved = checkedSnapshot(draft.base);
      if (saved.revision > base.revision || !!saved.structure !== !!base.structure
        || (saved.revision === base.revision && !equal(saved, base))) throw new Error();
      function proposal(value: FormesquisseConflict['proposal']) {
        const { document, structure } = checkedSnapshot({ ...value, revision: saved.revision });
        if (!!structure !== !!saved.structure) throw new Error();
        return { document, structure };
      }
      const next = proposal(draft.proposal);
      const operation = draft.pending;
      if (operation && (operation.baseRevision !== saved.revision || typeof operation.id !== 'string' || !operation.id)) {
        throw new Error();
      }
      const retry: FormesquisseOperation | undefined = operation
        ? { id: operation.id, baseRevision: saved.revision, ...proposal(operation) } : undefined;
      if (retry && !retry.structure) delete retry.structure;
      const reviews = new Map<number, FormesquisseConflict>();
      for (const item of draft.conflicts) {
        if (!Number.isSafeInteger(item.id) || item.id <= 0 || !Array.isArray(item.path)
          || !item.path.every((part: unknown) => typeof part === 'string')) throw new Error();
        const conflict = { id: item.id, path: item.path, base: checkedSnapshot(item.base),
          proposal: proposal(item.proposal), accepted: checkedSnapshot(item.accepted) };
        compareConflict(conflict);
        reviews.set(item.id, conflict);
      }
      const review = reviews.get(draft.resolving);
      if (draft.resolving !== undefined && (!review || !retry || review.accepted.revision !== saved.revision)) throw new Error();
      for (const [id, conflict] of reviews) {
        serial = Math.max(id, serial);
        unresolved.set(id, conflict);
      }
      resolving = review;
      pending = retry;
      base = saved;
      // An uncertain inverse has no optimistic local edit to replay on a stale base.
      if ((draft.inverse === 'undo' || draft.inverse === 'redo') && retry) {
        inversion = { direction: draft.inverse, applied: false };
      }
      local = next.document;
      structure = next.structure;
    } catch {
      return clearDraft('invalid');
    }
    report('stored');
  }

  let target = base.revision;
  restore();
  let connection: AbortController | undefined;
  let publish: (() => void) | undefined;

  async function synchronize(signal?: AbortSignal) {
    // Retry an uncertain commit before reading: it may already have been applied.
    let retries = 0;
    for (;;) {
      let stale = false;
      if (pending) {
        checkpoint();
        let accepted: boolean;
        try {
          accepted = await transport.commit(structuredClone(pending), signal);
        } catch (error) {
          signal?.throwIfAborted();
          if (!(error instanceof FormesquisseWriteDenied)) throw error;
          // Keep the latest draft (including typing during the request) outside the retry queue.
          history.discard();
          inversion = undefined;
          refused = resolving ? pending.document : local;
          resolving = undefined;
          local = base.document;
          structure = base.structure;
          pending = undefined;
          clearDraft('denied');
          continue;
        }
        signal?.throwIfAborted();
        if (accepted) {
          const start = base;
          base = { revision: pending.baseRevision + 1, document: pending.document, structure: pending.structure };
          history.accepted(start, base, inversion?.direction);
          if (inversion) inversion.applied = true;
          if (resolving || inversion) {
            if (resolving) unresolved.delete(resolving.id);
            local = base.document;
            structure = base.structure;
          }
        }
        // A stale arbitration must never enter the automatic merge/retry path.
        resolving = undefined;
        inversion = undefined;
        stale = !accepted;
        pending = undefined;
        checkpoint();
      }
      const expected = target;
      const latest = checkedSnapshot(await transport.read(signal));
      signal?.throwIfAborted();
      if (latest.revision < expected) throw new Error('Révision annoncée indisponible.');
      if (!!latest.structure !== !!base.structure || (latest.revision === base.revision && !equal(latest.structure, base.structure))) {
        throw new Error('Structure de session incohérente.');
      }
      if (latest.revision < base.revision || (latest.revision === base.revision && (stale || !equal(latest.document, base.document)))) {
        throw new Error('Révision de collaboration incohérente.');
      }
      if (latest.revision > base.revision) {
        history.discard();
        const proposal = { document: local, structure };
        const discarded: string[][] = [];
        if (!changed()) {
          local = latest.document;
          structure = latest.structure;
        } else if (base.structure && structure && latest.structure) {
          const result = mergeStructure(
            { document: base.document, structure: base.structure }, { document: local, structure },
            { document: latest.document, structure: latest.structure }, merge, discarded,
          );
          local = copyDocument(result.document);
          structure = result.structure;
        } else {
          const merged = copyDocument(merge(base.document, local, latest.document, [], discarded) as SurveyObject);
          // Without identities a concurrent rename cannot be inferred from positions.
          // Keep both versions for review rather than publishing a broken redirect.
          const broken = documentEndings(merged).filter(item => item.missing.length || item.ambiguous.length);
          const existing = broken.length ? [...documentEndings(local), ...documentEndings(latest.document)] : [];
          if (broken.some(item => !existing.some(previous => equal(previous, item)))) {
            discarded.push([]);
            local = latest.document;
          } else local = merged;
        }
        for (const path of discarded) {
          unresolved.set(++serial, { id: serial, path, base, proposal, accepted: latest });
          conflicts.push(path.slice());
        }
        base = latest;
        if (changed() || unresolved.size || status === 'stored') checkpoint();
      }
      if (resolving) {
        if (resolving.accepted.revision !== base.revision || changed()) {
          resolving = undefined;
        } else {
          const { candidate } = compareConflict(resolving);
          const { document, structure } = checkedSnapshot({ ...candidate, revision: base.revision });
          pending = { id: nextId(), baseRevision: base.revision, document, ...(structure && { structure }) };
          continue;
        }
      }
      if (!changed()) {
        history.discard();
        return;
      }
      if (stale && ++retries >= 5) throw new Error('Modifications concurrentes répétées. Relancez la synchronisation.');
      history.sending();
      pending = { id: nextId(), baseRevision: base.revision, document: local, ...(structure && { structure }) };
    }
  }

  function sync() {
    if (running) return running;
    const signal = connection?.signal;
    async function drain() {
      try {
        do {
          await synchronize(signal);
          signal?.throwIfAborted();
          // A notification or edit may have arrived while a read was in flight.
        } while (base.revision < target || changed());
      } finally {
        if (!signal?.aborted) running = undefined;
      }
    }
    running = drain();
    return running;
  }

  function connect(onUpdate: () => void, onError: (error: unknown) => void) {
    if (connection || running) throw new Error('Session de collaboration déjà active.');
    const controller = new AbortController();
    connection = controller;
    let unsubscribe: (() => void) | undefined;
    let refreshing = false;

    function disconnect() {
      if (controller.signal.aborted) return;
      controller.abort();
      running = undefined;
      connection = undefined;
      publish = undefined;
      target = base.revision;
      unsubscribe?.();
    }

    function fail(error: unknown) {
      if (controller.signal.aborted) return;
      disconnect();
      onError(error);
    }

    function refresh() {
      if (refreshing || controller.signal.aborted) return;
      refreshing = true;
      sync().then(() => {
        refreshing = false;
        if (controller.signal.aborted) return;
        if (base.revision < target || changed()) refresh();
        else onUpdate();
      }, fail);
    }

    try {
      publish = refresh;
      unsubscribe = transport.subscribe?.(revision => {
        if (controller.signal.aborted) return;
        if (!Number.isSafeInteger(revision) || revision < 0) {
          fail(new Error('Révision de collaboration invalide.'));
        } else if (revision > Math.max(base.revision, target)) {
          target = revision;
          refresh();
        }
      }, fail);
      if (controller.signal.aborted) unsubscribe?.();
      else refresh();
    } catch (error) {
      fail(error);
    }
    return disconnect;
  }

  return {
    get resolvingConflict() { return !!resolving; },
    get recoveryStatus() { return status; },
    get document() { return structuredClone(local); },
    get revision() { return base.revision; },
    get hasPendingChanges() { return !!resolving || !!pending || changed(); },
    takeRefusedDraft() {
      const draft = refused;
      refused = undefined;
      return draft && structuredClone(draft);
    },
    takeConflicts() { return conflicts.splice(0); },
    get conflicts() {
      return Array.from(unresolved.values(), conflict => {
        const { names, property, values, wholeDocument } = compareConflict(conflict);
        return structuredClone({ ...conflict, names, property, values, wholeDocument });
      });
    },
    keepShared(id: number) {
      if (resolving?.id !== id && unresolved.delete(id)) checkpoint();
    },
    async reapply(id: number, reviewedRevision: number, replaceDocument = false) {
      const conflict = unresolved.get(id);
      if (!conflict || resolving || pending || changed() || running) return 'busy' as const;
      if (conflict.accepted.revision !== reviewedRevision) return 'review' as const;
      if (!replaceDocument && compareConflict(conflict).wholeDocument && base.revision === reviewedRevision) {
        return 'confirm' as const;
      }
      resolving = conflict;
      try {
        // Use the same serialized, abortable read/commit loop as ordinary edits.
        const request = sync();
        publish?.();
        await request;
        if (!unresolved.has(id)) return 'applied' as const;
        if (base.revision !== reviewedRevision) {
          conflict.accepted = base;
          checkpoint();
          return 'review' as const;
        }
        return 'denied' as const;
      } finally {
        if (!pending && resolving === conflict) resolving = undefined;
      }
    },
    get structure() { return structure?.slice(); },
    canChangeHistory(direction: HistoryDirection) {
      return history.has(direction) && !pending && !resolving && !changed() && !unresolved.size;
    },
    async changeHistory(direction: HistoryDirection, validate?: (document: SurveyObject) => boolean) {
      if (!structure || pending || resolving || running || changed() || unresolved.size) return false;
      const candidate = history.candidate(direction, { document: local, structure });
      if (!candidate || (validate && !validate(structuredClone(candidate.document)))) return false;
      if (pending || resolving || running || changed()) return false;
      // A stale inverse must never be automatically rebased or partially committed.
      pending = { id: nextId(), baseRevision: base.revision, ...candidate };
      const attempt = { direction, applied: false };
      inversion = attempt;
      const request = sync();
      publish?.();
      await request;
      return attempt.applied;
    },
    get changingHistory() { return !!inversion; },
    edit(document: SurveyObject, previousIndices?: number[], group?: number) {
      if (inversion) throw new Error("Modification de l’historique en cours.");
      if (resolving) throw new Error('Arbitrage en cours.');
      const next = copyDocument(document);
      if (structure) {
        if (!previousIndices && !sameLayout(local, next)) throw new Error('Positions de session requises.');
        const previous = structure;
        const ids = previousIndices?.map(index => {
          if (index === -1) return crypto.randomUUID();
          if (!Number.isInteger(index) || !previous[index]) throw new Error('Position de session invalide.');
          return previous[index];
        }) ?? previous;
        checkStructure(next, ids);
        history.enqueue({ document: local, structure }, { document: next, structure: ids }, group);
        structure = ids;
      }
      local = next;
      checkpoint();
      publish?.();
    },
    sync,
    connect,
  };
}

function checkedSnapshot({ revision, document, structure }: FormesquisseSnapshot): FormesquisseSnapshot {
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('Révision de collaboration invalide.');
  if (structure !== undefined) checkStructure(document, structure);
  return { revision, document: copyDocument(document), structure: structure?.slice() };
}
