import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import themes from 'survey-core/themes';
import { downloadJson } from './json-download.js';
import { SurveyImportError } from './survey-document.js';
import { isFormesquisseTheme, parseFormesquisseTheme } from './survey-theme.js';
import type { FormesquisseTheme } from './survey-theme.js';

const themeFamilies = [
  ['Default', 'Standard'], ['Soft', 'Doux'], ['Contrast', 'Contrasté'], ['Borderless', 'Sans bordure'],
  ['Flat', 'Plat'], ['Plain', 'Sobre'], ['ThreeDimensional', 'Relief'], ['Monochrome', 'Monochrome'],
] as const;
const themeVariants = [
  ['Light', 'clair'], ['Dark', 'sombre'], ['LightPanelless', 'clair sans panneaux'], ['DarkPanelless', 'sombre sans panneaux'],
] as const;
const themeGroups = themeFamilies.map(([family, label]) => ({
  label,
  presets: themeVariants.map(([variant, description]) => {
    const id = `${family}${variant}` as const;
    return { id, label: `${label} ${description}`, theme: themes[id] };
  }),
}));
const presets = themeGroups.flatMap(({ presets }) => presets);

const colors = [
  { key: '--sjs2-color-project-brand-600', label: 'Couleur principale' },
  { key: '--sjs2-color-utility-surface-survey', label: 'Couleur de fond' },
  { key: '--sjs2-color-fg-basic-primary', label: 'Couleur du texte' },
];
const fonts = [
  ['system-ui, sans-serif', 'Police système'], ['Arial, sans-serif', 'Arial'],
  ['Georgia, serif', 'Georgia'], ['"Courier New", monospace', 'Courier New'],
] as const;
const spacings = [['6px', 'Compact'], ['8px', 'Standard'], ['10px', 'Aéré'], ['12px', 'Très aéré']] as const;

export function SurveyThemeEditor({ value, onChange, readOnly }: {
  value: unknown;
  onChange: (theme?: FormesquisseTheme) => void;
  readOnly: boolean;
}) {
  const headingId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const importAttempt = useRef(0);
  const theme = isFormesquisseTheme(value) ? value : undefined;
  const [edit, setEdit] = useState<{ source: unknown; values: Record<string, string> }>({ source: value, values: {} });
  const [feedback, setFeedback] = useState<{ source: unknown; error?: boolean; message: string }>();
  if (edit.source !== value) setEdit({ source: value, values: {} });

  useLayoutEffect(() => {
    if (readOnly) importAttempt.current += 1;
  }, [readOnly]);

  const preset = theme && presets.find(({ theme: candidate }) => candidate.themeName === (theme.themeName ?? 'default')
    && candidate.colorPalette === (theme.colorPalette ?? 'light')
    && ('isPanelless' in candidate && candidate.isPanelless === true) === Boolean(theme.isPanelless));
  const variables = theme?.cssVariables ?? {};
  const edits = readOnly ? {} : edit.values;
  const changes = Object.entries(edits).filter(([key, text]) => text.trim() !== (variables[key] ?? ''));
  const invalidColors = colors.filter(({ key }) => {
    const text = edits[key]?.trim();
    return text && text !== variables[key] && !globalThis.CSS?.supports('color', text);
  });

  function changeTheme(next: FormesquisseTheme | undefined, message: string) {
    importAttempt.current += 1;
    onChange(next);
    setEdit({ source: value, values: {} });
    setFeedback({ source: JSON.stringify(next) === JSON.stringify(value) ? value : next, message });
  }

  function selectPreset(id: string) {
    const selected = presets.find((candidate) => candidate.id === id);
    if (selected) changeTheme(selected.theme, `Thème « ${selected.label} » appliqué.`);
  }

  function applySettings() {
    if (!changes.length || invalidColors.length) return;

    const cssVariables = { ...variables };
    for (const [key, text] of changes) {
      if (text.trim()) cssVariables[key] = text.trim();
      else delete cssVariables[key];
    }
    changeTheme({ ...theme, cssVariables }, 'Réglages du thème appliqués.');
  }

  async function importTheme(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || readOnly) return;

    const attempt = ++importAttempt.current;
    setFeedback(undefined);
    try {
      const text = await file.text();
      if (attempt !== importAttempt.current) return;
      changeTheme(parseFormesquisseTheme(text), `Thème importé depuis « ${file.name} ».`);
    } catch (error) {
      if (attempt !== importAttempt.current) return;
      setFeedback({ source: value, error: true, message: error instanceof SurveyImportError ? error.message : 'Le fichier de thème n’a pas pu être lu.' });
    }
  }

  function updateVariable(key: string, text: string) {
    setEdit({ source: value, values: { ...edit.values, [key]: text } });
  }

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel fq-editor-fields" aria-labelledby={headingId}>
        <h2 id={headingId}>Thème du formulaire</h2>
        <label>
          Thème prédéfini
          <select value={preset?.id ?? (value === undefined ? 'DefaultLight' : '')} disabled={readOnly}
            onChange={(event) => selectPreset(event.currentTarget.value)}>
            {value !== undefined && !preset && <option value="" disabled>{theme ? 'Thème personnalisé' : 'Thème illisible'}</option>}
            {themeGroups.map(({ label, presets }) => (
              <optgroup key={label} label={label}>
                {presets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <p className="fq-editor-hint">Ouvrez <strong>Aperçu</strong> pour voir le thème appliqué au formulaire.</p>
        {value !== undefined && !theme && (
          <p className="fq-survey-json-diagnostic" data-error role="status">
            Le thème enregistré est invalide. Choisissez un thème prédéfini ou importez un autre fichier.
          </p>
        )}
        <input ref={fileInput} type="file" accept=".json,application/json" hidden disabled={readOnly} onChange={importTheme} />
        <div className="fq-editor-actions">
          <button className="fq-editor-button" type="button" disabled={readOnly} onClick={() => fileInput.current?.click()}>Importer le thème</button>
          <button className="fq-editor-button" type="button" disabled={value !== undefined && !theme} onClick={() => {
            downloadJson('theme.json', theme ?? themes.DefaultLight);
            setFeedback({ source: value, message: 'Le fichier theme.json est prêt à être téléchargé.' });
          }}>Exporter le thème</button>
          <button className="fq-editor-button" type="button" disabled={readOnly || value === undefined} onClick={() => {
            changeTheme(undefined, 'Thème standard rétabli.');
          }}>Réinitialiser le thème</button>
        </div>
        {feedback && Object.is(feedback.source, value) && (
          <p className="fq-survey-json-diagnostic" data-error={feedback.error || undefined} role={feedback.error ? 'alert' : 'status'}>
            {feedback.message}
          </p>
        )}
      </section>
      <section className="fq-editor-panel" aria-labelledby={`${headingId}-settings`}>
        <h2 id={`${headingId}-settings`}>Réglages d’apparence</h2>
        <fieldset className="fq-editor-controls fq-editor-fields fq-theme-fields" disabled={readOnly}>
          {colors.map(({ key, label }) => {
            const invalid = invalidColors.some((field) => field.key === key);
            return (
              <label key={key}>
                {label}
                <input
                  value={edits[key] ?? variables[key] ?? ''}
                  placeholder="Valeur par défaut"
                  spellCheck={false}
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? `${headingId}-color-error` : `${headingId}-color-help`}
                  onChange={(event) => updateVariable(key, event.currentTarget.value)}
                />
              </label>
            );
          })}
          <ThemeSelect label="Police" options={fonts} variable="--sjs2-typography-font-family-text"
            variables={variables} edits={edits} onChange={updateVariable} />
          <ThemeSelect label="Espacement" options={spacings} variable="--sjs2-base-unit-spacing"
            variables={variables} edits={edits} onChange={updateVariable} />
        </fieldset>
        <p className="fq-editor-hint" id={`${headingId}-color-help`}>Saisissez une couleur CSS, par exemple <code>#7c3aed</code>.</p>
        {invalidColors.length > 0 && (
          <p className="fq-survey-json-diagnostic" data-error id={`${headingId}-color-error`} role="status">
            Corrigez {invalidColors.length === 1 ? 'la couleur signalée' : 'les couleurs signalées'} avant d’appliquer les réglages.
          </p>
        )}
        <button className="fq-editor-button fq-editor-primary" type="button"
          disabled={!changes.length || invalidColors.length > 0} onClick={applySettings}>
          Appliquer les réglages
        </button>
      </section>
    </div>
  );
}

function ThemeSelect({ label, options, variable, variables, edits, onChange }: {
  label: string;
  options: readonly (readonly [string, string])[];
  variable: string;
  variables: Record<string, string>;
  edits: Record<string, string>;
  onChange: (key: string, text: string) => void;
}) {
  const original = variables[variable];
  return (
    <label>
      {label}
      <select value={edits[variable] ?? original ?? ''} onChange={(event) => onChange(variable, event.currentTarget.value)}>
        <option value="">Par défaut</option>
        {original && !options.some(([value]) => value === original) && <option value={original}>{original}</option>}
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}
