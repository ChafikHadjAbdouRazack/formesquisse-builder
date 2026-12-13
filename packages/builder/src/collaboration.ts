import { isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { parseSurveyDocument } from './survey-document.js';

export interface FormesquisseSnapshot {
  revision: number;
  document: SurveyObject;
}

export interface FormesquisseOperation {
  id: string;
  baseRevision: number;
  document: SurveyObject;
}

/** One transport per document. Commits must be atomic and idempotent by id. */
export interface FormesquisseTransport {
  read(): Promise<FormesquisseSnapshot>;
  /** True for an accepted operation (including retries), false for a stale base. */
  commit(operation: FormesquisseOperation): Promise<boolean>;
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

function merge(base: unknown, local: unknown, remote: unknown, path: string[], conflicts: string[][]): unknown {
  if (equal(local, base) || equal(local, remote)) return remote;
  if (equal(remote, base)) return local;
  if (isSurveyObject(base) && isSurveyObject(local) && isSurveyObject(remote)) {
    const entries: [string, unknown][] = [];
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const value = merge(member(base, key), member(local, key), member(remote, key), [...path, key], conflicts);
      if (value !== undefined) entries.push([key, value]);
    }
    return Object.fromEntries(entries);
  }
  if (Array.isArray(base) && Array.isArray(local) && Array.isArray(remote)
    && sameFields(base, local) && sameFields(base, remote)) {
    return base.map((item, index) => merge(item, local[index], remote[index], [...path, String(index)], conflicts));
  }
  conflicts.push(path);
  return remote;
}

export function createFormesquisseCollaboration(
  initial: FormesquisseSnapshot, transport: FormesquisseTransport, nextId: () => string = () => crypto.randomUUID(),
) {
  let base = checkedSnapshot(initial);
  let local = base.document;
  let pending: FormesquisseOperation | undefined;
  let running: Promise<void> | undefined;
  const conflicts: string[][] = [];

  async function synchronize() {
    // Retry an uncertain commit before reading: it may already have been applied.
    let retries = 0;
    for (;;) {
      let stale = false;
      if (pending) {
        const accepted = await transport.commit(structuredClone(pending));
        if (accepted) base = { revision: pending.baseRevision + 1, document: pending.document };
        stale = !accepted;
        pending = undefined;
      }
      const latest = checkedSnapshot(await transport.read());
      if (latest.revision < base.revision || (latest.revision === base.revision && (stale || !equal(latest.document, base.document)))) {
        throw new Error('Révision de collaboration incohérente.');
      }
      if (latest.revision > base.revision) {
        const discarded: string[][] = [];
        local = copyDocument(merge(base.document, local, latest.document, [], discarded) as SurveyObject);
        conflicts.push(...discarded);
        base = latest;
      }
      if (equal(local, base.document)) return;
      if (stale && ++retries >= 5) throw new Error('Modifications concurrentes répétées. Relancez la synchronisation.');
      pending = { id: nextId(), baseRevision: base.revision, document: local };
    }
  }

  return {
    get document() { return structuredClone(local); },
    get revision() { return base.revision; },
    get hasPendingChanges() { return !!pending || !equal(local, base.document); },
    takeConflicts() { return conflicts.splice(0); },
    edit(document: SurveyObject) { local = copyDocument(document); },
    sync() {
      running ??= synchronize().finally(() => { running = undefined; });
      return running;
    },
  };
}

function checkedSnapshot({ revision, document }: FormesquisseSnapshot): FormesquisseSnapshot {
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('Révision de collaboration invalide.');
  return { revision, document: copyDocument(document) };
}
