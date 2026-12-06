import { FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseSaveStatus } from 'formesquisse-builder';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';

const storageKey = 'exemple-react.formulaire';

function readDraft() {
  try {
    const json = window.localStorage.getItem(storageKey);
    return json === null ? undefined : parseFormesquisseDocument(json);
  } catch {
    return undefined;
  }
}

function App() {
  const [draft, setDraft] = useState(readDraft);
  const [saveStatus, setSaveStatus] = useState<FormesquisseSaveStatus | undefined>(draft && { state: 'saved' });

  function save(document: FormesquisseDocument) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(document));
      setSaveStatus({ state: 'saved' });
    } catch {
      setSaveStatus({ state: 'error', onRetry: () => save(document) });
    }
  }

  function handleChange(document: FormesquisseDocument) {
    setDraft(document);
    save(document);
  }

  return (
    <main style={{ maxWidth: '75rem', margin: '2rem auto', paddingInline: '1rem', fontFamily: 'system-ui' }}>
      <FormesquisseBuilder document={draft} onChange={handleChange} saveStatus={saveStatus} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
