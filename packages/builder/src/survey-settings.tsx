import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { FormLayoutSettings } from './layout-settings.js';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { isEditableText, isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { PreservedProperties } from './question-fields.js';
import { isAvailableDestination, surveyDestinationKey } from './survey-document.js';
import type { FormesquisseDestination, SurveyDraft } from './survey-document.js';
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
    <label data-fq-property={name}>
      {localizedLabel}
      <input value={current} placeholder={fallback || undefined} onChange={(event) => update(event.target.value)} />
    </label>
  );
}

function RedirectSetting({ value, onChange }: { value: string; onChange: SettingsChange }) {
  const { t } = useEditorLocalization();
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
        {t('Adresse de redirection')}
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
        {error ? t('Saisissez une adresse HTTP(S) ou un chemin relatif valide.') : t('La redirection s’exécute à la fin du rendu répondant.')}
      </p>
      <button className="fq-editor-button" type="button" disabled={url === value} onClick={apply}>{t('Appliquer la redirection')}</button>
    </div>
  );
}

function DestinationSetting({ value, destinations = [], onChange }: {
  value: unknown;
  destinations?: readonly FormesquisseDestination[];
  onChange: SettingsChange;
}) {
  const { t } = useEditorLocalization();
  const id = typeof value === 'string' ? value : '';
  const unavailable = id && !isAvailableDestination(id, destinations);
  const options = destinations.filter(({ id }) => isAvailableDestination(id, destinations));
  return (
    <fieldset className="fq-editor-panel fq-editor-fields">
      <legend>{t('Destination des réponses')}</legend>
      <label>
        {t('Point de collecte')}
        <select value={id} onChange={event => onChange({ [surveyDestinationKey]: event.target.value || undefined })}>
          <option value="">{t('Aucune destination sélectionnée')}</option>
          {unavailable && <option value={id} disabled>{destinations.find(item => item.id === id)?.label ?? id}</option>}
          {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      {unavailable && <p role="alert">{t('Destination indisponible ({0}). Remplacez-la ou retirez-la.', id)}</p>}
    </fieldset>
  );
}

export function SurveySettings({ draft, references, onChange, readOnly, destinations, children }: {
  destinations?: readonly FormesquisseDestination[];
  draft: SurveyDraft;
  references: SurveyReferenceOptions;
  onChange: SettingsChange;
  readOnly: boolean;
  children?: ReactNode;
}) {
  const { locale: editorLocale, t } = useEditorLocalization();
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
        {(destinations || properties[surveyDestinationKey] !== undefined) && (
          <DestinationSetting value={properties[surveyDestinationKey]} destinations={destinations} onChange={onChange} />
        )}
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>{t('Numérotation et progression')}</legend>
          <SelectSetting label={t('Numérotation des questions')} value={numbering === true ? 'on' : numbering === false ? 'off' : numbering}
            options={numberingOptions} onChange={(showQuestionNumbers) => onChange({ showQuestionNumbers })} />
          <ToggleSetting label={t('Numéroter les pages')} checked={properties.showPageNumbers === true}
            onChange={(showPageNumbers) => onChange({ showPageNumbers })} />
          <ToggleSetting label={t('Afficher la barre de progression')} checked={showProgress} onChange={(showProgressBar) => onChange({
            showProgressBar, progressBarLocation: properties.progressBarLocation ?? legacyLocation,
          })} />
          {showProgress && <>
            <SelectSetting label={t('Position de la barre')} value={progressLocation} options={progressLocations}
              onChange={(progressBarLocation) => onChange({ showProgressBar: true, progressBarLocation })} />
            <SelectSetting label={t('Calcul de la progression')} value={progressType} options={progressTypes}
              onChange={(progressBarType) => onChange({ progressBarType })} />
            {progressType === 'pages' && <ToggleSetting label={t('Afficher les libellés des pages')}
              checked={showProgressText === true} onChange={(progressBarShowNavigationText) => onChange({
                progressBarShowNavigationText, progressBarShowPageTitles: undefined,
              })} />}
          </>}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>{t('Navigation')}</legend>
          {Object.entries(buttonLabels).map(([key, label]) => (
            <TextSetting key={key} label={t(label)} name={key} value={properties[key]} locale={locale} onChange={onChange} />
          ))}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>{t('Logo et page de départ')}</legend>
          <TextSetting label={t('Adresse du logo')} name="logo" value={properties.logo} locale={locale} onChange={onChange} />
          <SelectSetting label={t('Position du logo')} value={properties.logoPosition ?? 'left'} options={logoPositions}
            onChange={(logoPosition) => onChange({ logoPosition })} />
          <ToggleSetting label={t('Utiliser la première page comme page de départ')} checked={showStart === true}
            onChange={(firstPageIsStartPage) => onChange({ firstPageIsStartPage, firstPageIsStarted: undefined })} />
          {showStart === true && pages.length < 2 && <p className="fq-editor-hint">{t('Ajoutez une deuxième page pour utiliser la page de départ.')}</p>}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>{t('Minuterie du quiz')}</legend>
          <ToggleSetting label={t('Activer la minuterie')} checked={showTimer === true}
            onChange={(enabled) => onChange({
              showTimer: enabled, showTimerPanel: undefined,
              timerLocation: properties.timerLocation ?? (legacyTimerLocation === 'bottom' ? 'bottom' : undefined),
            })} />
          {showTimer === true && <>
            <TimeLimitSetting label={t('Durée totale (secondes)')} name="timeLimit" legacyName="maxTimeToFinish"
              properties={properties} onChange={onChange} />
            <TimeLimitSetting label={t('Durée par défaut par page (secondes)')} name="timeLimitPerPage" legacyName="maxTimeToFinishPage"
              properties={properties} onChange={onChange} />
            <SelectSetting label={t('Compteurs affichés')} value={timerMode === 'all' ? 'combined' : timerMode ?? 'combined'}
              options={{ combined: 'Page et formulaire', page: 'Page', survey: 'Formulaire' }}
              onChange={(timerInfoMode) => onChange({ timerInfoMode, showTimerPanelMode: undefined })} />
            <SelectSetting label={t('Position de la minuterie')}
              value={properties.timerLocation ?? (legacyTimerLocation === 'bottom' ? 'bottom' : 'top')}
              options={{ top: 'En haut', bottom: 'En bas' }}
              onChange={(timerLocation) => onChange({ timerLocation, showTimer: true, showTimerPanel: undefined })} />
          </>}
        </fieldset>
        <fieldset className="fq-editor-panel fq-editor-fields">
          <legend>{t('Fin du formulaire')}</legend>
          <ToggleSetting label={t('Afficher l’écran de fin')} checked={showCompletion === true}
            onChange={(showCompletePage) => onChange({ showCompletePage, showCompletedPage: undefined })} />
          <TextSetting label={t('Message de fin (HTML)')} name="completedHtml" value={properties.completedHtml} locale={locale}
            references={{ ...references, result: quizResultReferences }} onChange={onChange} />
          {isEditableText(properties.navigateToUrl)
            ? <RedirectSetting key={properties.navigateToUrl} value={properties.navigateToUrl ?? ''} onChange={onChange} />
            : <PreservedProperties names={['navigateToUrl']} />}
        </fieldset>
        <FormLayoutSettings properties={properties} onChange={onChange} />
        {children}
      </div>
      {localized && <p className="fq-editor-hint">{t('Les champs déjà traduits modifient la langue d’ouverture du formulaire,')} {localeLabel(locale, editorLocale)}.</p>}
    </fieldset>
  );
}

function TimeLimitSetting({ label, name, legacyName, properties, onChange, placeholder }: {
  label: string;
  name: string;
  legacyName: string;
  properties: SurveyObject;
  onChange: SettingsChange;
  placeholder?: string;
}) {
  const { t } = useEditorLocalization();
  const value = properties[name] ?? properties[legacyName];
  if (value !== undefined && (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)) {
    return <PreservedProperties names={[properties[name] === undefined ? legacyName : name]} />;
  }
  return <IntegerSetting propertyKey={`${name} ${legacyName}`} label={label} min={0} value={value} placeholder={placeholder ?? t('Sans limite')}
    onChange={(limit) => onChange({ [name]: limit, [legacyName]: undefined }, true)} />;
}

export function PageNavigationSettings({ properties, locale, onChange }: {
  properties: SurveyObject;
  locale: string;
  onChange: SettingsChange;
}) {
  const { t } = useEditorLocalization();
  const navigation = properties.showNavigationButtons ?? properties.navigationButtonsVisibility ?? 'inherit';
  const value = navigation === true ? 'show' : navigation === false ? 'hide' : navigation;

  return (
    <fieldset className="fq-editor-fields fq-option-properties">
      <legend>{t('Navigation de la page')}</legend>
      <SelectSetting propertyKey="showNavigationButtons navigationButtonsVisibility" label={t('Boutons de navigation')} value={value} options={{
        inherit: 'Comme le formulaire', show: 'Afficher', hide: 'Masquer',
      }} onChange={(choice) => onChange({
        showNavigationButtons: choice === 'inherit' ? undefined : choice === 'show',
        navigationButtonsVisibility: undefined,
      })} />
      <TextSetting label={t('Libellé dans la progression')} name="navigationTitle" value={properties.navigationTitle}
        locale={locale} onChange={onChange} />
      <TextSetting label={t('Description dans la progression')} name="navigationDescription" value={properties.navigationDescription}
        locale={locale} onChange={onChange} />
      <TimeLimitSetting label={t('Durée de cette page (secondes)')} name="timeLimit" legacyName="maxTimeToFinish"
        properties={properties} onChange={onChange} placeholder={t('Durée par défaut')} />
    </fieldset>
  );
}
