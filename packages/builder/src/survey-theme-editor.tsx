import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import themes from 'survey-core/themes';
import { useEditorLocalization } from './editor-localization.js';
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
    return { id, label, description, theme: themes[id] };
  }),
}));
const presets = themeGroups.flatMap(({ presets }) => presets);

const fonts = [
  ['system-ui, sans-serif', 'Police système'], ['Arial, sans-serif', 'Arial'],
  ['Georgia, serif', 'Georgia'], ['"Courier New", monospace', 'Courier New'],
] as const;
const spacings = [['6px', 'Compact'], ['8px', 'Standard'], ['10px', 'Aéré'], ['12px', 'Très aéré']] as const;
const imageFits = [['contain', 'Contenir'], ['cover', 'Couvrir']] as const;
const horizontal = [['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']] as const;
const vertical = [['top', 'Haut'], ['middle', 'Milieu'], ['bottom', 'Bas']] as const;

type ThemeField = {
  key: string;
  label: string;
} & (
  | { kind: 'text' | 'color' | 'font-size' }
  | { kind: 'number'; max?: number; step: number }
  | { kind: 'select' | 'boolean'; options: readonly (readonly [string, string])[] }
);
type ThemeScope = 'theme' | 'cssVariables' | 'header';

const groups: readonly { title: string; scope: ThemeScope; fields: readonly ThemeField[] }[] = [
  { title: 'Couleurs et typographie', scope: 'cssVariables', fields: [
    { key: '--sjs2-color-project-brand-600', label: 'Couleur principale', kind: 'color' },
    { key: '--sjs2-color-utility-surface-survey', label: 'Couleur de fond', kind: 'color' },
    { key: '--sjs2-color-fg-basic-primary', label: 'Couleur du texte', kind: 'color' },
    { key: '--sjs2-typography-font-family-text', label: 'Police', kind: 'select', options: fonts },
    { key: '--sjs2-base-unit-font-size', label: 'Taille de base des caractères', kind: 'font-size' },
    { key: '--sjs2-base-unit-spacing', label: 'Espacement', kind: 'select', options: spacings },
  ] },
  { title: 'Arrière-plan du formulaire', scope: 'theme', fields: [
    { key: 'backgroundImage', label: 'URL de l’image de fond', kind: 'text' },
    { key: 'backgroundImageFit', label: 'Ajustement de l’image de fond', kind: 'select', options: [['auto', 'Taille d’origine'], ...imageFits] },
    { key: 'backgroundImageAttachment', label: 'Défilement de l’image de fond', kind: 'select', options: [['scroll', 'Avec le formulaire'], ['fixed', 'Image fixe']] },
    { key: 'backgroundOpacity', label: 'Opacité de l’image de fond', kind: 'number', max: 1, step: 0.01 },
  ] },
  { title: 'Questions et champs de saisie', scope: 'cssVariables', fields: [
    { key: '--sjs2-color-component-panel-simple-default-bg', label: 'Fond des cartes de questions', kind: 'color' },
    { key: '--sjs2-color-component-formbox-default-bg', label: 'Fond des champs de saisie', kind: 'color' },
  ] },
  { title: 'Type d’en-tête', scope: 'theme', fields: [
    { key: 'headerView', label: 'Présentation de l’en-tête', kind: 'select', options: [['basic', 'Simple'], ['advanced', 'Avancée']] },
  ] },
  { title: 'Couleurs et typographie de l’en-tête', scope: 'cssVariables', fields: [
    { key: '--sjs2-color-component-survey-header-default-bg', label: 'Fond de l’en-tête avancé', kind: 'color' },
    { key: '--sjs2-color-component-survey-header-default-title', label: 'Couleur du titre du formulaire', kind: 'color' },
    { key: '--sjs2-color-component-survey-header-default-description', label: 'Couleur de la description du formulaire', kind: 'color' },
    { key: '--sjs2-typography-font-family-component-survey-header-title', label: 'Police du titre', kind: 'select', options: fonts },
    { key: '--sjs2-typography-font-size-component-survey-header-title', label: 'Taille du titre du formulaire', kind: 'font-size' },
  ] },
  { title: 'Mise en page de l’en-tête avancé', scope: 'header', fields: [
    { key: 'height', label: 'Hauteur sur ordinateur (px)', kind: 'number', step: 1 },
    { key: 'mobileHeight', label: 'Hauteur sur mobile (px)', kind: 'number', step: 1 },
    { key: 'inheritWidthFrom', label: 'Largeur de l’en-tête', kind: 'select', options: [['survey', 'Largeur du formulaire'], ['container', 'Largeur du conteneur']] },
    { key: 'textAreaWidth', label: 'Largeur de la zone de texte (px)', kind: 'number', step: 1 },
    { key: 'overlapEnabled', label: 'Superposition avec le formulaire', kind: 'boolean', options: [['true', 'Oui'], ['false', 'Non']] },
    { key: 'backgroundImage', label: 'URL de l’image d’en-tête', kind: 'text' },
    { key: 'backgroundImageFit', label: 'Ajustement de l’image d’en-tête', kind: 'select', options: [...imageFits, ['fill', 'Étirer'], ['tile', 'Répéter']] },
    { key: 'backgroundImageOpacity', label: 'Opacité de l’image d’en-tête', kind: 'number', max: 1, step: 0.01 },
    { key: 'logoPositionX', label: 'Position horizontale du logo', kind: 'select', options: horizontal },
    { key: 'logoPositionY', label: 'Position verticale du logo', kind: 'select', options: vertical },
    { key: 'titlePositionX', label: 'Position horizontale du titre', kind: 'select', options: horizontal },
    { key: 'titlePositionY', label: 'Position verticale du titre', kind: 'select', options: vertical },
    { key: 'descriptionPositionX', label: 'Position horizontale de la description', kind: 'select', options: horizontal },
    { key: 'descriptionPositionY', label: 'Position verticale de la description', kind: 'select', options: vertical },
  ] },
];

function fieldError(field: ThemeField, text: string) {
  if (!text) return;
  if (field.kind === 'color' && !CSS.supports('color', text)) return 'Saisissez une couleur CSS valide.';
  if (field.kind === 'font-size' && !CSS.supports('font-size', `calc(${text} * 1)`)) return 'Saisissez une taille CSS, par exemple 18px.';
  if (field.kind === 'number') {
    const value = Number(text);
    if (!Number.isFinite(value) || value < 0 || value > (field.max ?? Infinity)) {
      return field.max === 1 ? 'Saisissez un nombre entre 0 et 1.' : 'Saisissez un nombre positif ou nul.';
    }
  }
}

export function SurveyThemeEditor({ value, onChange, readOnly }: {
  value: unknown;
  onChange: (theme?: FormesquisseTheme) => void;
  readOnly: boolean;
}) {
  const { t } = useEditorLocalization();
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
  const edits = readOnly ? {} : edit.values;
  const source: Record<ThemeScope, Record<string, unknown> | undefined> = {
    theme: theme,
    cssVariables: theme?.cssVariables,
    header: theme?.header && { ...theme.header },
  };
  const settings = groups.map(({ title, scope, fields }) => ({
    title, scope,
    fields: fields.map((field) => {
      const id = `${scope}-${field.key}`;
      const original = source[scope]?.[field.key];
      const current = original === undefined ? '' : String(original);
      const text = edits[id] ?? current;
      const changed = edits[id] !== undefined && text.trim() !== current;
      return { field, id, text, changed, error: changed ? fieldError(field, text.trim()) : undefined };
    }),
  }));
  const changed = settings.some(({ fields }) => fields.some((field) => field.changed));
  const invalid = settings.some(({ fields }) => fields.some((field) => field.error));

  function changeTheme(next: FormesquisseTheme | undefined, message: string) {
    importAttempt.current += 1;
    onChange(next);
    setEdit({ source: value, values: {} });
    setFeedback({ source: JSON.stringify(next) === JSON.stringify(value) ? value : next, message });
  }

  function selectPreset(id: string) {
    const selected = presets.find((candidate) => candidate.id === id);
    if (selected) changeTheme(selected.theme, t('Thème « {0} » appliqué.', t('{0} {1}', t(selected.label), t(selected.description))));
  }

  function applySettings() {
    if (!changed || invalid || readOnly) return;

    const next = { ...theme };
    const targets = { theme: next, cssVariables: { ...theme?.cssVariables }, header: { ...theme?.header } };
    for (const { scope, fields } of settings) {
      const target: Record<string, unknown> = targets[scope];
      for (const { field, text, changed } of fields) {
        if (!changed) continue;
        const value = text.trim();
        if (!value) delete target[field.key];
        else target[field.key] = field.kind === 'number' ? Number(value) : field.kind === 'boolean' ? value === 'true' : value;
      }
    }
    for (const scope of ['cssVariables', 'header'] as const) {
      if (settings.some((group) => group.scope === scope && group.fields.some((field) => field.changed))) {
        Object.assign(next, { [scope]: targets[scope] });
      }
    }
    if (!isFormesquisseTheme(next as unknown)) next.cssVariables ??= {};
    changeTheme(next, t('Réglages du thème appliqués.'));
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
      changeTheme(parseFormesquisseTheme(text, t), t('Thème importé depuis « {0} ».', file.name));
    } catch (error) {
      if (attempt !== importAttempt.current) return;
      setFeedback({ source: value, error: true, message: error instanceof SurveyImportError ? error.message : t('Le fichier de thème n’a pas pu être lu.') });
    }
  }

  function updateField(key: string, text: string) {
    setEdit((previous) => ({ source: value, values: { ...previous.values, [key]: text } }));
  }

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel fq-editor-fields" aria-labelledby={headingId}>
        <h2 id={headingId}>{t('Thème du formulaire')}</h2>
        <label>
          {t('Thème prédéfini')}
          <select value={preset?.id ?? (value === undefined ? 'DefaultLight' : '')} disabled={readOnly}
            onChange={(event) => selectPreset(event.currentTarget.value)}>
            {value !== undefined && !preset && <option value="" disabled>{theme ? t('Thème personnalisé') : t('Thème illisible')}</option>}
            {themeGroups.map(({ label, presets }) => (
              <optgroup key={label} label={t(label)}>
                {presets.map(({ id, label, description }) => <option key={id} value={id}>{t('{0} {1}', t(label), t(description))}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <p className="fq-editor-hint">{t('Ouvrez')} <strong>{t('Aperçu')}</strong> {t('pour voir le thème appliqué au formulaire.')}</p>
        {value !== undefined && !theme && (
          <p className="fq-survey-json-diagnostic" data-error role="status">
            {t('Le thème enregistré est invalide. Choisissez un thème prédéfini ou importez un autre fichier.')}
          </p>
        )}
        <input ref={fileInput} type="file" accept=".json,application/json" hidden disabled={readOnly} onChange={importTheme} />
        <div className="fq-editor-actions">
          <button className="fq-editor-button" type="button" disabled={readOnly} onClick={() => fileInput.current?.click()}>{t('Importer le thème')}</button>
          <button className="fq-editor-button" type="button" disabled={value !== undefined && !theme} onClick={() => {
            downloadJson('theme.json', theme ?? themes.DefaultLight);
            setFeedback({ source: value, message: t('Le fichier theme.json est prêt à être téléchargé.') });
          }}>{t('Exporter le thème')}</button>
          <button className="fq-editor-button" type="button" disabled={readOnly || value === undefined} onClick={() => {
            changeTheme(undefined, t('Thème standard rétabli.'));
          }}>{t('Réinitialiser le thème')}</button>
        </div>
        {feedback && Object.is(feedback.source, value) && (
          <p className="fq-survey-json-diagnostic" data-error={feedback.error || undefined} role={feedback.error ? 'alert' : 'status'}>
            {feedback.message}
          </p>
        )}
      </section>
      <section className="fq-editor-panel" aria-labelledby={`${headingId}-settings`}>
        <h2 id={`${headingId}-settings`}>{t('Réglages d’apparence')}</h2>
        <p className="fq-editor-hint">{t('Saisissez les couleurs au format CSS, par exemple')} <code>#7c3aed</code>.</p>
        {settings.map(({ title, fields }) => (
          <fieldset key={title} className="fq-editor-controls fq-editor-fields fq-theme-fields" disabled={readOnly}>
            <legend>{t(title)}</legend>
            {fields.map(({ field, id, text, error }) => (
              <ThemeControl key={id} field={field} value={text} error={error} onChange={(text) => updateField(id, text)} />
            ))}
          </fieldset>
        ))}
        <button className="fq-editor-button fq-editor-primary" type="button"
          disabled={!changed || invalid || readOnly} onClick={applySettings}>
          {t('Appliquer les réglages')}
        </button>
      </section>
    </div>
  );
}

function ThemeControl({ field, value, error, onChange }: {
  field: ThemeField;
  value: string;
  error?: string;
  onChange: (text: string) => void;
}) {
  const { t } = useEditorLocalization();
  const labelId = useId();
  const errorId = `${labelId}-error`;
  return (
    <label>
      <span id={labelId}>{t(field.label)}</span>
      {'options' in field ? (
        <select value={value} onChange={(event) => onChange(event.currentTarget.value)}>
          <option value="">{t('Par défaut')}</option>
          {value && !field.options.some(([option]) => option === value) && <option value={value}>{value}</option>}
          {field.options.map(([option, text]) => <option key={option} value={option}>{t(text)}</option>)}
        </select>
      ) : (
        <input
          type={field.kind === 'number' ? 'number' : 'text'}
          min={field.kind === 'number' ? 0 : undefined}
          max={field.kind === 'number' ? field.max : undefined}
          step={field.kind === 'number' ? field.step : undefined}
          value={value}
          placeholder={t('Valeur par défaut')}
          spellCheck={false}
          aria-labelledby={labelId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
      {error && <span id={errorId} className="fq-survey-json-diagnostic" data-error role="status">{t(error)}</span>}
    </label>
  );
}
