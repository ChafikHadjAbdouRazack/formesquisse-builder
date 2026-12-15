import { RemoteSession } from './remote-session';
import { FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type { FormesquisseAttachmentHandlers, FormesquisseSubmitHandler, FormesquisseDocument, FormesquisseEditorConfiguration, FormesquisseSaveStatus } from 'formesquisse-builder';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';
import 'formesquisse-builder/survey.css';
import { CodeMirrorJsonEditor } from './code-mirror-json-editor';
import { customPalette, customTemplates } from './custom-palette';
import { customPropertyGroups } from './custom-properties';
import { Journal, createExtensions } from './extensions';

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

const submitAnswers: FormesquisseSubmitHandler = async (answers, { submissionId }) => {
  const response = await fetch('/api/reponses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionId },
    body: JSON.stringify(answers),
  });
  if (!response.ok) throw new Error('Échec de la collecte');
};

function PublicAttachmentTest({ schema, api }: { schema: FormesquisseDocument; api: boolean }) {
  const [answers, setAnswers] = useState<object>();
  const [attempts, setAttempts] = useState(0);
  const [testSchema] = useState(() => ({
    ...schema, cookieName: undefined, surveyId: undefined, surveyPostId: undefined,
    navigateToUrl: undefined, navigateToUrlOnCondition: undefined,
  }));
  const [attachmentHandlers] = useState<FormesquisseAttachmentHandlers>(() => {
    const filesByReference = new Map<string, File>();
    let nextReference = 1;
    function captureAnswers(model: Parameters<NonNullable<FormesquisseAttachmentHandlers['onUploadFiles']>>[0]) {
      setAnswers(model.data);
    }
    return {
      onUploadFiles(model, { files, callback }) {
        if (!api) model.onComplete.add(captureAnswers);
        callback(files.map((file) => {
          const content = `piece-test-${nextReference++}`;
          filesByReference.set(content, file);
          return { file, content };
        }));
      },
      onDownloadFile(_, { content, callback }) {
        const file = filesByReference.get(content);
        if (!file) {
          callback('error', 'La pièce de test est introuvable.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => callback('success', reader.result as string);
        reader.onerror = reader.onabort = () => callback('error', 'La pièce de test est illisible.');
        reader.readAsDataURL(file);
      },
      onClearFiles(_, { fileName, value, callback }) {
        if (typeof value === 'string') filesByReference.delete(value);
        if (Array.isArray(value)) {
          for (const { name, content } of value) {
            if (fileName === null || name === fileName) filesByReference.delete(content);
          }
        }
        callback('success', value);
      },
    };
  });

  return (
    <>
      {api && <h1>Test de collecte</h1>}
      <FormesquisseBuilder publicHeading={api ? null : undefined} schema={testSchema} onSubmit={api ? (payload, context) => {
        setAttempts(count => count + 1);
        return submitAnswers(payload, context);
      } : undefined} attachmentHandlers={{
        ...attachmentHandlers,
        onUploadFiles: (model, event) => attachmentHandlers.onUploadFiles!(model, event),
      }} />
      {api && <p>Tentatives d’envoi : {attempts}</p>}
      {answers && <pre aria-label="Références des pièces dans les réponses">{JSON.stringify(answers, null, 2)}</pre>}
    </>
  );
}

function App() {
  const [draft, setDraft] = useState(readDraft);
  const [saveStatus, setSaveStatus] = useState<FormesquisseSaveStatus | undefined>(draft && { state: 'saved' });
  const [enabled, setEnabled] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [extensions] = useState(() => createExtensions((message) => setEvents((list) => [...list.slice(-19), message])));
  const [limited, setLimited] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [useCodeMirror, setUseCodeMirror] = useState(false);
  const [useCustomPalette, setUseCustomPalette] = useState(false);
  const [compactPalette, setCompactPalette] = useState(false);
  const [api, setApi] = useState(false);
  const [publicTest, setPublicTest] = useState(false);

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
        <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Activer les extensions</label>
        <label><input type="checkbox" checked={limited} onChange={(event) => setLimited(event.target.checked)} /> Limiter l’éditeur</label>
        <label><input type="checkbox" checked={readOnly} onChange={(event) => setReadOnly(event.target.checked)} /> Lecture seule</label>
        <label><input type="checkbox" checked={useCodeMirror} onChange={(event) => setUseCodeMirror(event.target.checked)} /> Utiliser CodeMirror pour le JSON</label>
        <label><input type="checkbox" checked={useCustomPalette} onChange={(event) => setUseCustomPalette(event.target.checked)} /> Utiliser la palette personnalisée</label>
        {useCustomPalette && <label><input type="checkbox" checked={compactPalette} onChange={(event) => setCompactPalette(event.target.checked)} /> Palette compacte</label>}
        {!publicTest && <label><input type="checkbox" checked={api} onChange={event => setApi(event.target.checked)} /> Envoyer les réponses à /api/reponses</label>}
        {draft && <button type="button" onClick={() => setPublicTest(!publicTest)}>
          {publicTest ? 'Revenir au concepteur' : api ? 'Tester la soumission API' : 'Tester le stockage des pièces en mode public'}
        </button>}
      </fieldset>
      <Journal.Provider value={events}>
        {publicTest && draft ? <PublicAttachmentTest schema={draft} api={api} /> : (
          <FormesquisseBuilder onSubmit={api ? submitAnswers : undefined} document={draft} onChange={handleChange} saveStatus={saveStatus}
            configuration={{
              extensions: enabled ? extensions : undefined,
              ...(limited ? limitedConfiguration : undefined), readOnly,
              jsonEditor: useCodeMirror ? CodeMirrorJsonEditor : undefined,
              palette: useCustomPalette ? { ...customPalette, compact: compactPalette } : undefined,
              propertyGroups: useCustomPalette ? customPropertyGroups : undefined,
              fieldTemplates: useCustomPalette
                ? [...(limited ? limitedConfiguration.fieldTemplates ?? [] : []), ...customTemplates]
                : limited ? limitedConfiguration.fieldTemplates : undefined,
            }} />
        )}
      </Journal.Provider>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode>
  {new URLSearchParams(location.search).get('mode') === 'coedition' ? <RemoteSession /> : <App />}
</StrictMode>);
