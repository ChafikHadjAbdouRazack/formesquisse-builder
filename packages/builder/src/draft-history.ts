import { toSurveySchema } from './survey-document.js';
import type { SurveyDraft } from './survey-document.js';
import type { SurveyObject } from './question-types.js';

export interface EditorSelection {
  pageId: number;
  questionId?: number;
}

interface DraftSnapshot {
  draft: SurveyDraft;
  document: SurveyObject;
  selection: EditorSelection;
}

export type HistoryDirection = 'undo' | 'redo';

interface DraftHistory {
  current: DraftSnapshot;
  undo: DraftSnapshot[];
  redo: DraftSnapshot[];
  inputGroup?: number;
}

export function createDraftHistory(draft: SurveyDraft): DraftHistory {
  return {
    current: { draft, document: toSurveySchema(draft), selection: { pageId: draft.pages[0].id } },
    undo: [],
    redo: [],
  };
}

export function recordDraftChange(
  history: DraftHistory,
  draft: SurveyDraft,
  selection = history.current.selection,
  inputGroup?: number,
): DraftHistory {
  const document = toSurveySchema(draft);
  const json = JSON.stringify(document);
  if (json === JSON.stringify(history.current.document)) return history;

  const inputStart = inputGroup !== undefined && inputGroup === history.inputGroup ? history.undo.at(-1) : undefined;
  const revertedInput = inputStart && json === JSON.stringify(inputStart.document);
  const undo = inputStart ? history.undo : [...history.undo, history.current];

  return {
    current: { draft, document, selection },
    undo: revertedInput ? undo.slice(0, -1) : undo,
    redo: [],
    inputGroup: revertedInput ? undefined : inputGroup,
  };
}

export function restoreDraft(history: DraftHistory, direction: HistoryDirection): DraftHistory {
  const current = history[direction].at(-1);
  if (!current) return history;

  return direction === 'undo'
    ? { current, undo: history.undo.slice(0, -1), redo: [...history.redo, history.current] }
    : { current, undo: [...history.undo, history.current], redo: history.redo.slice(0, -1) };
}
