import { FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type {
  FormesquisseDocument, FormesquisseEditorAppearance, FormesquisseEditorDirection, FormesquisseSaveStatus,
} from 'formesquisse-builder';
import { useState } from 'react';

const customAppearance: FormesquisseEditorAppearance = {
  accentColor: '#632bb0',
  accentTextColor: '#fff',
  textColor: '#271a3d',
  borderColor: '#bba3d6',
  panelBackground: '#f7f0ff',
  panelRadius: '1.25rem',
};

const customEnglishMessages = { 'Aperçu': 'Test this form' };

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
  const [locale, setLocale] = useState('fr');
  const [direction, setDirection] = useState<FormesquisseEditorDirection>('ltr');
  const [customStyle, setCustomStyle] = useState(false);
  const [customMessages, setCustomMessages] = useState(false);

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

  return (
    <>
      <details className="demo-editor-preferences">
        <summary>Langue et apparence de l’éditeur</summary>
        <div>
          <label>
            Langue de l’éditeur
            <select value={locale} onChange={(event) => setLocale(event.currentTarget.value)}>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            Sens de lecture de l’éditeur
            <select value={direction} onChange={(event) => setDirection(event.currentTarget.value === 'rtl' ? 'rtl' : 'ltr')}>
              <option value="ltr">De gauche à droite</option>
              <option value="rtl">De droite à gauche</option>
            </select>
          </label>
          <label>
            <input type="checkbox" checked={customStyle} onChange={(event) => setCustomStyle(event.currentTarget.checked)} />
            Style violet
          </label>
          {locale === 'en' && (
            <label>
              <input type="checkbox" checked={customMessages} onChange={(event) => setCustomMessages(event.currentTarget.checked)} />
              Libellé d’aperçu personnalisé
            </label>
          )}
        </div>
      </details>
      <FormesquisseBuilder document={draft.document} onChange={saveDraft} saveStatus={saveStatus} configuration={{
        locale, direction, appearance: customStyle ? customAppearance : undefined,
        messages: customMessages && locale === 'en' ? customEnglishMessages : undefined,
      }} />
    </>
  );
}
