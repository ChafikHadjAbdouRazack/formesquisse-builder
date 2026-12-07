import { FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseSaveStatus } from 'formesquisse-builder';
import { useState } from 'react';

const storageKey = 'formesquisse-builder.demo.draft.v1';

interface StoredDraft {
  document?: FormesquisseDocument;
  state?: 'saved' | 'error';
}

export function readDraft(): StoredDraft {
  try {
    const json = window.localStorage.getItem(storageKey);
    return json === null ? {} : { document: parseFormesquisseDocument(json), state: 'saved' };
  } catch {
    return { state: 'error' };
  }
}

export function DemoEditor() {
  const [draft, setDraft] = useState(readDraft);

  function saveDraft(document: FormesquisseDocument) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(document));
      setDraft({ document, state: 'saved' });
    } catch {
      setDraft({ document, state: 'error' });
    }
  }

  function retry() {
    if (draft.document) saveDraft(draft.document);
    else setDraft(readDraft());
  }

  const saveStatus: FormesquisseSaveStatus | undefined = draft.state === 'error'
    ? {
        state: 'error',
        message: draft.document ? undefined : 'Le brouillon enregistré n’a pas pu être chargé.',
        onRetry: retry,
      }
    : draft.state && { state: draft.state };

  return <FormesquisseBuilder document={draft.document} onChange={saveDraft} saveStatus={saveStatus} />;
}
