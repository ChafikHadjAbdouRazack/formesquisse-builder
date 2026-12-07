import { useId, useState } from 'react';
import { FormLayoutSettings } from './layout-settings.js';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { isEditableText, isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { PreservedProperties } from './question-fields.js';
import type { SurveyDraft } from './survey-document.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';
import { fallbackLocale, getOpeningLocale, getTranslationText, localeLabel } from './survey-translations.js';
import { isWebUrl } from './survey-view.js';

type SettingsChange = (changes: SurveyObject, fromInput?: boolean) => void;

const numberingOptions = {
  off: 'Aucune', on: 'Continue', onPage: 'Recommencer à chaque page', recursive: 'Hiérarchique',
};
const progressLocations = {
  auto: 'Automatique', aboveHeader: 'Au-dessus de l’en-tête', belowHeader: 'Sous l’en-tête',
  bottom: 'En bas', topBottom: 'En haut et en bas',
};
const progressTypes = {
  pages: 'Pages', questions: 'Questions répondues', requiredQuestions: 'Questions obligatoires répondues',
  correctQuestions: 'Réponses correctes',
};
const logoPositions = { left: 'À gauche', right: 'À droite', top: 'En haut', bottom: 'En bas', none: 'Masqué' };
const buttonLabels = {
  startSurveyText: 'Bouton Démarrer', pagePrevText: 'Bouton Précédent',
  pageNextText: 'Bouton Suivant', completeText: 'Bouton Terminer',
};
const quizResultReferences = [
  { name: 'correctAnswers', title: 'Nombre de bonnes réponses' },
  { name: 'incorrectAnswers', title: 'Nombre de mauvaises réponses' },
  { name: 'questionCount', title: 'Nombre de questions évaluées' },
];

export const pageNavigationProperties = [
  'showNavigationButtons', 'navigationButtonsVisibility', 'navigationTitle', 'navigationDescription', 'timeLimit', 'maxTimeToFinish',
];

export function applySettings<T extends SurveyObject>(properties: T, changes: SurveyObject): T {
  const next = { ...properties };
  const result: SurveyObject = next;
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) delete result[key];
    else result[key] = value;
  }
  return next;
}

function ToggleSetting({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="fq-required-checkbox">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function TextSetting({ label, name, value, locale, onChange, references }: {
  label: string;
  name: string;
  value: unknown;
  locale: string;
  onChange: SettingsChange;
  references?: SurveyReferenceOptions;
}) {
  const localizations = isSurveyObject(value) ? value : undefined;
  const key = localizations ? locale : fallbackLocale;
  const current = getTranslationText(value, key);
  const fallback = localizations && getTranslationText(value, fallbackLocale);
  const localizedLabel = localizations ? `${label} · ${locale}` : label;

  if (localizations ? Object.hasOwn(localizations, key) && typeof localizations[key] !== 'string' : !isEditableText(value)) {
    return <PreservedProperties names={[name]} />;
  }

  function update(text: string, fromInput = true) {
    const changed = localizations ? applySettings(localizations, { [key]: text || undefined }) : text || undefined;
    onChange({ [name]: changed }, fromInput);
  }

  if (references) {
    return <SurveyReferenceField label={localizedLabel} rows={4} value={current} placeholder={fallback || undefined}
      references={references} onChange={update} />;
  }

  return (
    <label>
      {localizedLabel}
      <input value={current} placeholder={fallback || undefined} onChange={(event) => update(event.target.value)} />
    </label>
  );
}

function RedirectSetting({ value, onChange }: { value: string; onChange: SettingsChange }) {
  const hintId = useId();
  const [input, setInput] = useState(value);
  const [error, setError] = useState(false);
  const url = input.trim();

  function apply() {
    if (url === value) return;
    if (url && !isWebUrl(url)) {
      setError(true);
      return;
    }
    setInput(url);
    onChange({ navigateToUrl: url || undefined });
  }

  return (
    <div className="fq-editor-fields">
      <label>
        Adresse de redirection
        <input value={input} aria-describedby={hintId} aria-invalid={error || undefined} onChange={(event) => {
          setInput(event.target.value);
          setError(false);
        }} onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          apply();
        }} />
      </label>
      <p id={hintId} className={error ? 'fq-field-error' : 'fq-editor-hint'} role={error ? 'alert' : undefined}>
        {error ? 'Saisissez une adresse HTTP(S) ou un chemin relatif valide.' : 'La redirection s’exécute à la fin du rendu répondant.'}
      </p>
      <button className="fq-editor-button" type="button" disabled={url === value} onClick={apply}>Appliquer la redirection</button>
    </div>
  );
}

export function SurveySettings({ draft, references, onChange, readOnly }: {
  draft: SurveyDraft;
  references: SurveyReferenceOptions;
  onChange: SettingsChange;
  readOnly: boolean;
}) {
  const { properties, pages } = draft;
  const locale = getOpeningLocale(properties);
  const numbering = properties.showQuestionNumbers ?? 'off';
  const progress = properties.showProgressBar;
  const legacyLocation = typeof progress === 'string' && progress !== 'off' ? progress : undefined;
  const showProgress = progress === true || legacyLocation !== undefined;
  const location = properties.progressBarLocation ?? legacyLocation ?? 'auto';
  const progressLocation = location === 'top' ? 'aboveHeader' : location === 'both' ? 'topBottom' : location;
  const storedProgressType = properties.progressBarType ?? 'pages';
  const progressType = storedProgressType === 'buttons' ? 'pages'
    : storedProgressType === 'requiredQuestion' || storedProgressType === 'correctQuestion' ? `${storedProgressType}s` : storedProgressType;
  const showStart = properties.firstPageIsStartPage ?? properties.firstPageIsStarted;
  const showCompletion = properties.showCompletePage ?? properties.showCompletedPage ?? true;
  const legacyTimerLocation = properties.showTimerPanel;
  const showTimer = properties.showTimer ?? (legacyTimerLocation === 'top' || legacyTimerLocation === 'bottom');
  const timerMode = properties.timerInfoMode ?? properties.showTimerPanelMode;
  const showProgressText = properties.progressBarShowNavigationText ?? properties.progressBarShowPageTitles ?? (storedProgressType === 'buttons');
  const localized = [...Object.keys(buttonLabels), 'logo', 'completedHtml'].some((key) => isSurveyObject(properties[key]));

  return (
    <fieldset className="fq-editor-controls" disabled={readOnly}>
      <div className="fq-form-settings">
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>Numérotation et progression</legend>
          <SelectSetting label="Numérotation des questions" value={numbering === true ? 'on' : numbering === false ? 'off' : numbering}
            options={numberingOptions} onChange={(showQuestionNumbers) => onChange({ showQuestionNumbers })} />
          <ToggleSetting label="Numéroter les pages" checked={properties.showPageNumbers === true}
            onChange={(showPageNumbers) => onChange({ showPageNumbers })} />
          <ToggleSetting label="Afficher la barre de progression" checked={showProgress} onChange={(showProgressBar) => onChange({
            showProgressBar, progressBarLocation: properties.progressBarLocation ?? legacyLocation,
          })} />
          {showProgress && <>
            <SelectSetting label="Position de la barre" value={progressLocation} options={progressLocations}
              onChange={(progressBarLocation) => onChange({ showProgressBar: true, progressBarLocation })} />
            <SelectSetting label="Calcul de la progression" value={progressType} options={progressTypes}
              onChange={(progressBarType) => onChange({ progressBarType })} />
            {progressType === 'pages' && <ToggleSetting label="Afficher les libellés des pages"
              checked={showProgressText === true} onChange={(progressBarShowNavigationText) => onChange({
                progressBarShowNavigationText, progressBarShowPageTitles: undefined,
              })} />}
          </>}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>Navigation</legend>
          {Object.entries(buttonLabels).map(([key, label]) => (
            <TextSetting key={key} label={label} name={key} value={properties[key]} locale={locale} onChange={onChange} />
          ))}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>Logo et page de départ</legend>
          <TextSetting label="Adresse du logo" name="logo" value={properties.logo} locale={locale} onChange={onChange} />
          <SelectSetting label="Position du logo" value={properties.logoPosition ?? 'left'} options={logoPositions}
            onChange={(logoPosition) => onChange({ logoPosition })} />
          <ToggleSetting label="Utiliser la première page comme page de départ" checked={showStart === true}
            onChange={(firstPageIsStartPage) => onChange({ firstPageIsStartPage, firstPageIsStarted: undefined })} />
          {showStart === true && pages.length < 2 && <p className="fq-editor-hint">Ajoutez une deuxième page pour utiliser la page de départ.</p>}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>Minuterie du quiz</legend>
          <ToggleSetting label="Activer la minuterie" checked={showTimer === true}
            onChange={(enabled) => onChange({
              showTimer: enabled, showTimerPanel: undefined,
              timerLocation: properties.timerLocation ?? (legacyTimerLocation === 'bottom' ? 'bottom' : undefined),
            })} />
          {showTimer === true && <>
            <TimeLimitSetting label="Durée totale (secondes)" name="timeLimit" legacyName="maxTimeToFinish"
              properties={properties} onChange={onChange} />
            <TimeLimitSetting label="Durée par défaut par page (secondes)" name="timeLimitPerPage" legacyName="maxTimeToFinishPage"
              properties={properties} onChange={onChange} />
            <SelectSetting label="Compteurs affichés" value={timerMode === 'all' ? 'combined' : timerMode ?? 'combined'}
              options={{ combined: 'Page et formulaire', page: 'Page', survey: 'Formulaire' }}
              onChange={(timerInfoMode) => onChange({ timerInfoMode, showTimerPanelMode: undefined })} />
            <SelectSetting label="Position de la minuterie"
              value={properties.timerLocation ?? (legacyTimerLocation === 'bottom' ? 'bottom' : 'top')}
              options={{ top: 'En haut', bottom: 'En bas' }}
              onChange={(timerLocation) => onChange({ timerLocation, showTimer: true, showTimerPanel: undefined })} />
          </>}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>Fin du formulaire</legend>
          <ToggleSetting label="Afficher l’écran de fin" checked={showCompletion === true}
            onChange={(showCompletePage) => onChange({ showCompletePage, showCompletedPage: undefined })} />
          <TextSetting label="Message de fin (HTML)" name="completedHtml" value={properties.completedHtml} locale={locale}
            references={{ ...references, result: quizResultReferences }} onChange={onChange} />
          {isEditableText(properties.navigateToUrl)
            ? <RedirectSetting value={properties.navigateToUrl ?? ''} onChange={onChange} />
            : <PreservedProperties names={['navigateToUrl']} />}
        </fieldset>
        <FormLayoutSettings properties={properties} onChange={onChange} />
      </div>
      {localized && <p className="fq-editor-hint">Les champs déjà traduits modifient la langue d’ouverture du formulaire, {localeLabel(locale)}.</p>}
    </fieldset>
  );
}

function TimeLimitSetting({ label, name, legacyName, properties, onChange, placeholder = 'Sans limite' }: {
  label: string;
  name: string;
  legacyName: string;
  properties: SurveyObject;
  onChange: SettingsChange;
  placeholder?: string;
}) {
  const value = properties[name] ?? properties[legacyName];
  if (value !== undefined && (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)) {
    return <PreservedProperties names={[properties[name] === undefined ? legacyName : name]} />;
  }
  return <IntegerSetting label={label} min={0} value={value} placeholder={placeholder}
    onChange={(limit) => onChange({ [name]: limit, [legacyName]: undefined }, true)} />;
}

export function PageNavigationSettings({ properties, locale, onChange }: {
  properties: SurveyObject;
  locale: string;
  onChange: SettingsChange;
}) {
  const navigation = properties.showNavigationButtons ?? properties.navigationButtonsVisibility ?? 'inherit';
  const value = navigation === true ? 'show' : navigation === false ? 'hide' : navigation;

  return (
    <fieldset className="fq-editor-fields fq-option-properties">
      <legend>Navigation de la page</legend>
      <SelectSetting label="Boutons de navigation" value={value} options={{
        inherit: 'Comme le formulaire', show: 'Afficher', hide: 'Masquer',
      }} onChange={(choice) => onChange({
        showNavigationButtons: choice === 'inherit' ? undefined : choice === 'show',
        navigationButtonsVisibility: undefined,
      })} />
      <TextSetting label="Libellé dans la progression" name="navigationTitle" value={properties.navigationTitle}
        locale={locale} onChange={onChange} />
      <TextSetting label="Description dans la progression" name="navigationDescription" value={properties.navigationDescription}
        locale={locale} onChange={onChange} />
      <TimeLimitSetting label="Durée de cette page (secondes)" name="timeLimit" legacyName="maxTimeToFinish"
        properties={properties} onChange={onChange} placeholder="Durée par défaut" />
    </fieldset>
  );
}
