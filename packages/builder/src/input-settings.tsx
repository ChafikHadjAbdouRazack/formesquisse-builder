import { useEditorLocalization } from './editor-localization.js';
import { InputExpressionSetting } from './input-expression-setting.js';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { getSurveyText, isEditableText, isNumericInput, isSurveyObject, questionInputTypes } from './question-types.js';
import type { Question } from './question-types.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

type InputQuestion = Extract<Question, { type: 'text' | 'comment' }>;

export function InputSettings({ question, references, onChange }: {
  question: InputQuestion;
  references: SurveyReferenceOptions;
  onChange: (question: InputQuestion, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  const format = question.type === 'text' ? question.inputType ?? 'text' : undefined;
  const numeric = isNumericInput(format);
  const masksSupported = format === 'text' || format === 'tel';
  const defaultValue = question.defaultValue;
  const editableDefault = isEditableText(defaultValue) || Number.isFinite(defaultValue);
  const placeholderKey = question.placeholder === undefined && question.placeHolder !== undefined ? 'placeHolder' : 'placeholder';

  function update(property: string, value: unknown, fromInput?: boolean) {
    onChange({ ...question, [property]: value }, fromInput);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Paramètres de saisie')}</legend>
      {format && (
        <SelectSetting propertyKey="inputType" label={t('Format de saisie')} value={format} options={questionInputTypes}
          onChange={(inputType) => {
            if (inputType !== format) update('inputType', inputType === 'text' ? undefined : inputType);
          }} />
      )}
      <label data-fq-property="placeholder">
        {t('Texte indicatif')}
        <input value={getSurveyText(question[placeholderKey])} readOnly={!isEditableText(question[placeholderKey])}
          onChange={(event) => update(placeholderKey, event.target.value || undefined, true)} />
      </label>
      {format && ['text', 'email', 'tel', 'password', 'url'].includes(format)
        && (question.maxLength === undefined || Number.isSafeInteger(question.maxLength)) && (
          <IntegerSetting propertyKey="maxLength" label={t('Nombre maximal de caractères')} value={question.maxLength as number | undefined}
            placeholder={t('Sans limite')} onChange={(maxLength) => update('maxLength', maxLength, true)} />
        )}
      {numeric && (isEditableText(question.step) || Number.isFinite(question.step)) && (
        <label data-fq-property="step">
          {t('Pas numérique')}
          <input type="number" step="any" key={format} defaultValue={question.step as number | string | undefined}
            placeholder={question.step === 'any' ? t('Aucun pas imposé') : t('Automatique')}
            onChange={({ currentTarget: input }) => {
              const invalid = input.validity.badInput || Boolean(input.value) && input.valueAsNumber <= 0;
              input.setCustomValidity(invalid ? t('Saisissez un pas supérieur à zéro.') : '');
              if (invalid) input.reportValidity();
              else update('step', input.value ? input.valueAsNumber : undefined, true);
            }} />
        </label>
      )}
      {masksSupported && <MaskSettings question={question} onChange={onChange} />}
      <label data-fq-property="defaultValue">
        {t('Valeur initiale')}
        {question.type === 'comment' ? (
          <textarea rows={2} value={editableDefault ? String(defaultValue ?? '') : ''} readOnly={!editableDefault}
            onChange={(event) => update('defaultValue', event.target.value || undefined, true)} />
        ) : (
          <input key={format} type={numeric ? 'number' : format === 'date' ? 'date' : 'text'} step={numeric ? 'any' : undefined}
            defaultValue={editableDefault ? String(defaultValue ?? '') : undefined} readOnly={!editableDefault}
            onChange={({ currentTarget: input }) => {
              if (!input.validity.badInput) update('defaultValue', input.value ? numeric ? input.valueAsNumber : input.value : undefined, true);
            }} />
        )}
      </label>
      <InputExpressionSetting propertyKey="defaultValueExpression" label={t('Valeur initiale calculée')} value={question.defaultValueExpression} references={references}
        onChange={(value) => update('defaultValueExpression', value)} />
    </fieldset>
  );
}

const maskTypes = { none: 'Aucun', pattern: 'Motif', datetime: 'Date et heure', numeric: 'Nombre', currency: 'Devise' } as const;
const numericMaskFields = {
  decimalSeparator: 'Séparateur décimal',
  thousandsSeparator: 'Séparateur de milliers',
} as const;
const currencyMaskFields = {
  currencySymbol: 'Symbole monétaire',
  currencyPattern: 'Format monétaire',
  prefix: 'Préfixe',
  suffix: 'Suffixe',
} as const;
const datePresets = { localeDate: 'Date locale', localeTime: 'Heure locale', localeDateTime: 'Date et heure locales' };

function MaskSettings({ question, onChange }: {
  question: InputQuestion;
  onChange: (question: InputQuestion, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  const type = question.maskType ?? 'none';
  const existing = question.maskSettings;
  const settings = isSurveyObject(existing) ? existing : {};
  const editable = existing === undefined || isSurveyObject(existing);
  const supported = typeof type === 'string' && Object.hasOwn(maskTypes, type);
  const numeric = type === 'numeric' || type === 'currency';

  function setSetting(key: string, value: unknown, fromInput = false) {
    onChange({ ...question, maskSettings: { ...settings, [key]: value } }, fromInput);
  }

  function changeMask(next: string) {
    if (next === type) return;
    onChange({ ...question, maskType: next === 'none' ? undefined : next });
  }

  function textField(key: string, label: string, placeholder?: string) {
    return <label data-fq-property={key} key={key}>
      {t(label)}
      <input value={getSurveyText(settings[key])} readOnly={!isEditableText(settings[key])} placeholder={placeholder}
        onChange={(event) => setSetting(key, event.target.value, true)} />
    </label>;
  }

  function checkbox(key: string, label: string, fallback = false) {
    const value = settings[key];
    return <label data-fq-property={key} className="fq-required-checkbox">
      <input type="checkbox" checked={typeof value === 'boolean' ? value : fallback}
        disabled={value !== undefined && typeof value !== 'boolean'} onChange={(event) => setSetting(key, event.target.checked)} />
      {t(label)}
    </label>;
  }

  if (!supported || !editable) return <small className="fq-editor-hint">{t('Le masque importé est conservé dans le JSON.')}</small>;

  return (
    <fieldset className="fq-option-properties">
      <legend data-fq-group="maskSettings">{t('Masque de saisie')}</legend>
      <SelectSetting propertyKey="maskType" label={t('Type de masque')} value={type} options={maskTypes} onChange={changeMask} />
      {(type === 'pattern' || type === 'datetime') && textField('pattern', type === 'datetime' ? 'Format personnalisé' : 'Motif',
        type === 'datetime' ? 'Ex. dd/mm/yyyy' : 'Ex. RS-999')}
      {type === 'datetime' && !settings.pattern && (
        <SelectSetting propertyKey="patternPreset" label={t('Format local')} value={settings.patternPreset ?? 'localeDate'} options={datePresets}
          onChange={(value) => setSetting('patternPreset', value)} />
      )}
      {numeric && (
        <>
          {Object.entries(numericMaskFields).map(([key, label]) => textField(key, label))}
          {(settings.precision === undefined || Number.isSafeInteger(settings.precision)) && (
            <IntegerSetting propertyKey="precision" label={t('Décimales')} key={String(type)} value={settings.precision as number | undefined}
              min={0} placeholder={t('Automatique')} onChange={(value) => setSetting('precision', value, true)} />
          )}
          {checkbox('allowNegativeValues', 'Autoriser les nombres négatifs', true)}
          {checkbox('showTrailingZeros', 'Afficher les zéros décimaux')}
        </>
      )}
      {type === 'currency' && Object.entries(currencyMaskFields).map(([key, label]) => textField(key, label))}
      {type !== 'none' && checkbox('saveMaskedValue', 'Enregistrer la réponse avec le masque')}
    </fieldset>
  );
}
