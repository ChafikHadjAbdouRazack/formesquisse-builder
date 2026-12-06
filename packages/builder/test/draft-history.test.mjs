import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraftHistory, recordDraftChange, restoreDraft } from '../dist/draft-history.js';
import { emptyDraft, parseSurveyDocument } from '../dist/survey-document.js';

function editPageTitle(draft, title) {
  const [page, ...otherPages] = draft.pages;
  return { ...draft, pages: [{ ...page, properties: { ...page.properties, title } }, ...otherPages] };
}

test('undoes a complete input session and redoes the final value', () => {
  const initial = createDraftHistory(emptyDraft);
  const typing = recordDraftChange(initial, editPageTitle(emptyDraft, 'Co'), undefined, 1);
  const finished = recordDraftChange(typing, editPageTitle(emptyDraft, 'Coordonnées'), undefined, 1);
  const undone = restoreDraft(finished, 'undo');

  assert.equal(undone.current.document.pages[0].title, 'Page 1');
  assert.equal(undone.undo.length, 0);
  assert.equal(restoreDraft(undone, 'redo').current.document.pages[0].title, 'Coordonnées');
  assert.equal(recordDraftChange(undone, emptyDraft), undone);
  assert.equal(recordDraftChange(undone, editPageTitle(emptyDraft, 'Contact')).redo.length, 0);
});

test('drops an input session that ends at its starting value', () => {
  const initial = createDraftHistory(emptyDraft);
  const earlier = recordDraftChange(initial, editPageTitle(emptyDraft, 'Contact'), undefined, 1);
  const typing = recordDraftChange(earlier, editPageTitle(emptyDraft, 'Projet'), undefined, 2);
  const reverted = recordDraftChange(typing, editPageTitle(emptyDraft, 'Contact'), undefined, 2);
  const newValue = recordDraftChange(reverted, editPageTitle(emptyDraft, 'Coordonnées'), undefined, 2);

  assert.equal(reverted.undo.length, 1);
  assert.equal(restoreDraft(newValue, 'undo').current.document.pages[0].title, 'Contact');
});

test('restores both pages and the selected question when undoing and redoing a move', () => {
  const draft = parseSurveyDocument('{"pages":[{"elements":[{"type":"text","name":"nom"}]},{"elements":[]}]}');
  const [source, destination] = draft.pages;
  const [question] = source.elements;
  const initial = createDraftHistory(draft);
  initial.current.selection = { pageId: source.id, questionId: question.id };

  const moved = recordDraftChange(initial, {
    ...draft,
    pages: [{ ...source, elements: [] }, { ...destination, elements: [question] }],
  }, { pageId: destination.id, questionId: question.id });
  const undone = restoreDraft(moved, 'undo');

  assert.deepEqual(undone.current, initial.current);
  assert.deepEqual(restoreDraft(undone, 'redo').current, moved.current);
});
