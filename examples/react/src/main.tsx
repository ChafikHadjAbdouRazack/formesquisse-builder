import { FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseEditorConfiguration, FormesquisseSaveStatus } from 'formesquisse-builder';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';

const storageKey = 'exemple-react.formulaire';

const limitedConfiguration: FormesquisseEditorConfiguration = {
  tabs: ['designer', 'rules', 'theme', 'translations'],
  paletteTypes: ['text', 'dropdown', 'boolean'],
  designerProperties: ['title', 'isRequired', 'typeSettings'],
  fieldTemplates: [
    {
      id: 'moyen-de-contact',
      label: 'Moyen de contact',
      description: 'Liste avec courriel et téléphone',
      definition: {
        type: 'dropdown',
        title: 'Moyen de contact',
        description: 'Choisissez votre moyen de contact préféré.',
        isRequired: true,
        choices: [
          { value: 'courriel', text: 'Courriel' },
          { value: 'telephone', text: 'Téléphone' },
        ],
      },
    },
    {
      id: 'accord-de-rappel',
      label: 'Accord de rappel',
      description: 'Question Oui/Non avec libellés personnalisés',
      definition: {
        type: 'boolean',
        title: 'Acceptez-vous d’être rappelé ?',
        displayMode: 'radio',
        labelTrue: 'Oui, rappelez-moi',
        labelFalse: 'Non, merci',
      },
    },
  ],
};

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
  const [limited, setLimited] = useState(false);
  const [readOnly, setReadOnly] = useState(false);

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
      <fieldset style={{
        display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1.25rem', margin: '0 0 1.5rem',
        padding: '0.75rem 1rem', border: '1px solid #d7e3e4', borderRadius: '0.625rem',
      }}>
        <legend>Configuration de l’application hôte</legend>
        <label><input type="checkbox" checked={limited} onChange={(event) => setLimited(event.target.checked)} /> Limiter l’éditeur</label>
        <label><input type="checkbox" checked={readOnly} onChange={(event) => setReadOnly(event.target.checked)} /> Lecture seule</label>
      </fieldset>
      <FormesquisseBuilder document={draft} onChange={handleChange} saveStatus={saveStatus}
        configuration={{ ...(limited ? limitedConfiguration : undefined), readOnly }} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
