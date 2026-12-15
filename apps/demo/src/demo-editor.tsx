import { configurationFromPreset, createFormesquissePreset, FormesquissePresetEditor, FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type {
  FormesquisseDesignerConfiguration, FormesquisseDocument, FormesquisseEditorAppearance, FormesquisseEditorDirection,
  FormesquissePreset, FormesquisseSaveStatus,
} from 'formesquisse-builder';
import { useDemoDestinations } from './collection-demo';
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
  const { destinations, controls } = useDemoDestinations();
  const [draft, setDraft] = useState(readDraft);
  const [session, setSession] = useState(0);
  const [clearError, setClearError] = useState(false);

  function clearDraft() {
    if (!window.confirm('Effacer le brouillon et son historique dans ce navigateur ? Cette action est irréversible.')) return;
    try {
      window.localStorage.removeItem(storageKey);
      setDraft({});
      setSession(value => value + 1);
      setClearError(false);
    } catch {
      setClearError(true);
    }
  }
  const [preset, setPreset] = useState(() => createFormesquissePreset());
  const { locale, direction, previewNavigation, designerNavigation, palette, properties } = preset;
  function update(changes: Partial<FormesquissePreset>) {
    setPreset(current => ({ ...current, ...changes }));
  }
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
      <details className="demo-tools">
        <summary>Options de la démo</summary>
        <p>Le brouillon reste dans ce navigateur. Utilisez des données fictives. Les listes distantes peuvent contacter leur source.</p>
        <button type="button" onClick={clearDraft}>Effacer le brouillon local</button>
        {clearError && <p role="alert">Impossible d’effacer le brouillon local.</p>}
        <details className="demo-editor-preferences">
          <summary>Langue et apparence de l’éditeur</summary>
          <div>
            <label>
              Langue de l’éditeur
              <select value={locale} onChange={(event) => update({ locale: event.currentTarget.value as typeof locale })}>
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              Sens de lecture de l’éditeur
              <select value={direction} onChange={(event) => update({ direction: event.currentTarget.value as FormesquisseEditorDirection })}>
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
        <details className="demo-editor-preferences">
          <summary>Aperçu et réglages du concepteur</summary>
          <div>
            <label>
              Navigation dans l’aperçu
              <select value={previewNavigation} onChange={(event) => update({ previewNavigation: event.currentTarget.value as typeof previewNavigation })}>
                <option value="select">Sélecteur de page</option>
                <option value="stepper">Page précédente et suivante</option>
                <option value="form">Navigation du formulaire</option>
              </select>
            </label>
            <label>
              Navigation dans le concepteur
              <select value={designerNavigation} onChange={(event) => update({ designerNavigation: event.currentTarget.value as typeof designerNavigation })}>
                <option value="buttons">Boutons de page</option>
                <option value="select">Sélecteur de page</option>
              </select>
            </label>
            <PanelPreference label="Panneau Types de questions" value={palette} onChange={palette => update({ palette })} />
            <PanelPreference label="Panneau Propriétés" value={properties} onChange={properties => update({ properties })} />
          </div>
        </details>
        {controls}
        <FormesquissePresetEditor value={preset} onApply={setPreset} />
      </details>
      <FormesquisseBuilder key={session} destinations={destinations} document={draft.document} onChange={saveDraft} saveStatus={saveStatus} configuration={{
        ...configurationFromPreset(preset), appearance: customStyle ? customAppearance : undefined,
        messages: customMessages && locale === 'en' ? customEnglishMessages : undefined,
      }} />
    </>
  );
}

function PanelPreference({ label, value, onChange }: {
  label: string;
  value: FormesquisseDesignerConfiguration['palette'];
  onChange: (value: FormesquisseDesignerConfiguration['palette']) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.currentTarget.value as typeof value)}>
        <option value="auto">Automatique</option>
        <option value="collapsible">Repliable</option>
        <option value="hidden">Masqué</option>
      </select>
    </label>
  );
}
