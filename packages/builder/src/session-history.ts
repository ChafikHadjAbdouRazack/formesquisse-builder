import { mergeStructure } from './collaboration-structure.js';
import type { FormesquisseSnapshot } from './collaboration.js';
import type { HistoryDirection } from './draft-history.js';
import type { SurveyObject } from './question-types.js';

type Version = { document: SurveyObject; structure: string[] };
type Action = { before: Version; after: Version; group?: number };
type Merge = Parameters<typeof mergeStructure>[3];

export function createSessionHistory(merge: Merge, equal: (a: unknown, b: unknown) => boolean) {
  const stacks: Record<HistoryDirection, Action[]> = { undo: [], redo: [] };
  let queued: Action[] = [];
  let sending: Action[] = [];

  function record(action: Action) {
    const previous = stacks.undo.at(-1);
    if (previous && action.group !== undefined && previous.group === action.group && equal(previous.after, action.before)) {
      previous.after = action.after;
      if (equal(previous.before, previous.after)) stacks.undo.pop();
    } else {
      stacks.undo.push(action);
      if (stacks.undo.length > 100) stacks.undo.shift();
    }
    stacks.redo.length = 0;
  }

  return {
    enqueue(before: Version, after: Version, group?: number) {
      if (!equal(before, after)) queued.push({ before, after, group });
    },
    sending() {
      sending = queued;
      queued = [];
    },
    discard() { queued = []; sending = []; },
    has(direction: HistoryDirection) { return !!stacks[direction].length; },
    accepted(start: FormesquisseSnapshot, end: FormesquisseSnapshot, direction?: HistoryDirection) {
      if (!start.structure || !end.structure) return;
      const before = { document: start.document, structure: start.structure };
      const after = { document: end.document, structure: end.structure };
      if (direction) {
        stacks[direction].pop();
        // The opposite operation must reverse exactly what the server accepted.
        stacks[direction === 'undo' ? 'redo' : 'undo'].push({ before, after });
      } else if (sending.length && equal(sending[0].before, before) && equal(sending.at(-1)!.after, after)) {
        sending.forEach(record);
      } else {
        // A rebased batch, recovered write or conflict resolution has one known accepted delta.
        record({ before, after });
      }
      sending = [];
    },
    candidate(direction: HistoryDirection, current: Version): Version | undefined {
      const action = stacks[direction].at(-1);
      if (!action) return;
      const { after, before } = action;
      if (equal(after, current)) return before;
      // Two structural changes can invalidate the original insertion anchors.
      if (!equal(after.structure, before.structure) && !equal(after.structure, current.structure)) return;
      const conflicts: string[][] = [];
      const result = mergeStructure(after, before, current, merge, conflicts);
      if (!conflicts.length && !equal(result, current)) return result;
    },
  };
}
