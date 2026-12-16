import { useId, useRef, useState } from 'react';
import { ConditionsParser } from 'survey-core';
import { useEditorLocalization } from './editor-localization.js';
import { RangeSettings } from './question-settings.js';
import { getSurveyText, isEditableText, isNumericInput, isRangeQuestion, isSurveyObject } from './question-types.js';
import type { Question, SurveyObject } from './question-types.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

type MessageProperty = 'requiredErrorText' | 'minErrorText' | 'maxErrorText';

export function ValidationSettings({ question, references, onChange }: {
  question: Question;
  references: SurveyReferenceOptions;
  onChange: (question: Question, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  function messageField(property: MessageProperty, label: string) {
    return (
      <label data-fq-property={property}>
        {t(label)}
        <input
          value={getSurveyText(question[property])}
          readOnly={!isEditableText(question[property])}
          onChange={(event) => onChange({ ...question, [property]: event.target.value || undefined }, true)}
        />
        {!isEditableText(question[property]) && <small>{t('Message importé conservé dans le JSON.')}</small>}
      </label>
    );
  }

  return (
    <div className="fq-editor-fields">
      {messageField('requiredErrorText', 'Message pour une réponse manquante')}
      {isRangeQuestion(question) && isNumericInput(question.inputType) && (
        <fieldset className="fq-option-properties">
          <legend>{t('Plage numérique')}</legend>
          <RangeSettings key={question.inputType} question={question} references={references} onChange={onChange} />
          {messageField('minErrorText', 'Message sous le minimum')}
          {messageField('maxErrorText', 'Message au-dessus du maximum')}
        </fieldset>
      )}
      <ValidatorSettings
        value={question.validators}
        questionType={question.type}
        multiple={question.type === 'imagepicker' && question.multiSelect === true}
        legend={question.type === 'text' || question.type === 'comment' ? t('Longueur et format') : t('Validateurs de réponse')}
        references={references}
        onChange={(validators) => onChange({ ...question, validators })}
      />
    </div>
  );
}

const validatorDefinitions = {
  text: { label: 'Longueur du texte', fields: ['minLength', 'maxLength'] },
  regex: { label: 'Expression régulière', fields: ['regex'] },
  email: { label: 'Adresse électronique', fields: [] },
  expression: { label: 'Condition de validation', fields: ['expression'] },
  numeric: { label: 'Valeur numérique', fields: ['minValue', 'maxValue'] },
  answercount: { label: 'Nombre de réponses', fields: ['minCount', 'maxCount'] },
} as const;

const inputLabels = {
  minLength: 'Longueur minimale',
  maxLength: 'Longueur maximale',
  regex: 'Expression régulière',
  expression: 'La réponse est valide si',
  minValue: 'Valeur minimale',
  maxValue: 'Valeur maximale',
  minCount: 'Nombre minimal de réponses',
  maxCount: 'Nombre maximal de réponses',
  text: 'Message si la réponse est invalide',
} as const;

type ValidatorType = keyof typeof validatorDefinitions;
type ValidatorField = keyof typeof inputLabels;
type Validator = SurveyObject & { type: ValidatorType };
const validatorFields = Object.keys(inputLabels) as ValidatorField[];
const integerFields: readonly ValidatorField[] = ['minLength', 'maxLength', 'minCount', 'maxCount'];
const numericFields: readonly ValidatorField[] = [...integerFields, 'minValue', 'maxValue'];

function isValidatorType(type: unknown): type is ValidatorType {
  return typeof type === 'string' && Object.hasOwn(validatorDefinitions, type);
}

function isEditableValidator(value: unknown): value is Validator {
  if (!isSurveyObject(value) || !isValidatorType(value.type)) return false;
  const fields: readonly ValidatorField[] = validatorDefinitions[value.type].fields;
  return fields.every((field) => {
    const setting = value[field];
    if (setting == null) return true;
    if (field === 'regex' || field === 'expression') return typeof setting === 'string';
    return typeof setting === 'number' && Number.isFinite(setting)
      && (!integerFields.includes(field) || Number.isSafeInteger(setting) && setting >= 0);
  });
}

function availableValidators(questionType: string, multiple: boolean): ValidatorType[] {
  if (questionType === 'text') return ['text', 'regex', 'email', 'numeric', 'expression'];
  if (questionType === 'comment') return ['text', 'regex', 'email', 'expression'];
  if (multiple || ['checkbox', 'tagbox', 'ranking'].includes(questionType)) return ['answercount', 'expression'];
  if (questionType === 'rating' || questionType === 'slider') return ['numeric', 'expression'];
  return ['expression'];
}

export function ValidatorSettings({ value, questionType, multiple = false, legend, references, onChange }: {
  value: unknown;
  questionType: string;
  multiple?: boolean;
  legend: string;
  references: SurveyReferenceOptions;
  onChange: (validators: unknown[] | undefined) => void;
}) {
  const { t } = useEditorLocalization();
  const [editing, setEditing] = useState<number | ValidatorType>();
  const addField = useRef<HTMLSelectElement>(null);
  if (value !== undefined && !Array.isArray(value)) {
    return <p className="fq-editor-hint">{t('La configuration des validateurs importés est conservée dans le JSON.')}</p>;
  }

  const validators: unknown[] = value ?? [];
  const types = availableValidators(questionType, multiple);
  const current = typeof editing === 'number' ? validators[editing] : undefined;
  const selected = isEditableValidator(current) ? current : undefined;
  const type = selected?.type ?? (typeof editing === 'string' ? editing : undefined);

  function closeEditor() {
    setEditing(undefined);
    addField.current?.focus();
  }

  function changeValidator(next?: Validator) {
    const updated = [...validators];
    if (typeof editing === 'number') updated.splice(editing, 1, ...(next ? [next] : []));
    else if (next) updated.push(next);
    onChange(updated.length ? updated : undefined);
    closeEditor();
  }

  return (
    <fieldset data-fq-property="validators" className="fq-option-properties">
      <legend>{t(legend)}</legend>
      {validators.length > 0 && (
        <ul className="fq-validation-list">
          {validators.map((validator, index) => {
            const kind = isSurveyObject(validator) ? validator.type : undefined;
            const label = isValidatorType(kind) ? validatorDefinitions[kind].label : typeof kind === 'string' ? kind : 'Validation importée';
            return (
              <li key={index}>
                <span>{t(label)}</span>
                {isEditableValidator(validator) ? (
                  <button
                    className="fq-editor-button"
                    type="button"
                    aria-label={t('Modifier la validation {0} · {1}', index + 1, t(label))}
                    aria-expanded={editing === index}
                    onClick={() => setEditing(index)}
                  >
                    {t('Modifier')}
                  </button>
                ) : <small className="fq-editor-hint">{t('Conservée dans le JSON')}</small>}
              </li>
            );
          })}
        </ul>
      )}
      <label>
        {t('Ajouter une validation')}
        <select ref={addField} value="" onChange={(event) => setEditing(event.target.value as ValidatorType)}>
          <option value="" disabled>{t('Choisir un type de validation')}</option>
          {types.map((kind) => <option value={kind} key={kind}>{t(validatorDefinitions[kind].label)}</option>)}
        </select>
      </label>
      {type && (
        <ValidatorEditor
          key={editing}
          type={type}
          validator={selected}
          references={references}
          onApply={changeValidator}
          onCancel={closeEditor}
        />
      )}
    </fieldset>
  );
}

function ValidatorEditor({ type, validator, references, onApply, onCancel }: {
  type: ValidatorType;
  validator?: Validator;
  references: SurveyReferenceOptions;
  onApply: (next?: Validator) => void;
  onCancel: () => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const initial = Object.fromEntries(validatorFields.map((field) => [
    field, field === 'text' ? getSurveyText(validator?.text) : String(validator?.[field] ?? ''),
  ])) as Record<ValidatorField, string>;
  const [draft, setDraft] = useState(initial);
  const fields: ValidatorField[] = [...validatorDefinitions[type].fields, 'text'];
  const validation = getValidatorError(type, draft, validator);
  const changed = !validator || fields.some((field) => draft[field] !== initial[field]);

  function apply() {
    if (validation || !changed) return;
    const next: Validator = { ...validator, type };
    for (const field of fields) {
      if (validator && draft[field] === initial[field]) continue;
      if (draft[field] === '') delete next[field];
      else next[field] = numericFields.includes(field) ? Number(draft[field]) : draft[field];
    }
    onApply(next);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{t(validatorDefinitions[type].label)}</legend>
      {type === 'answercount' && <p className="fq-editor-hint">{t('Pour exiger une sélection, rendez aussi la réponse obligatoire.')}</p>}
      {fields.map((field) => field === 'expression' ? (
        <SurveyReferenceField propertyKey={field} key={field} label={t(inputLabels[field])} value={draft[field]} rows={2} references={references}
          invalid={validation?.fields.includes(field) || undefined} describedBy={validation ? errorId : undefined}
          onChange={(expression) => setDraft({ ...draft, expression })} />
      ) : (
        <label data-fq-property={field} key={field}>
          {t(inputLabels[field])}
          <input
            value={draft[field]}
            inputMode={integerFields.includes(field) ? 'numeric' : numericFields.includes(field) ? 'decimal' : undefined}
            readOnly={field === 'text' && !isEditableText(validator?.text)}
            spellCheck={field === 'regex' ? false : undefined}
            placeholder={field === 'regex' ? t('Ex. ^[A-Z]{2}[0-9]{3}$') : undefined}
            aria-invalid={validation?.fields.includes(field) || undefined}
            aria-describedby={validation?.fields.includes(field) ? errorId : undefined}
            onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
          />
          {field === 'text' && !isEditableText(validator?.text) && <small>{t('Message importé conservé dans le JSON.')}</small>}
        </label>
      ))}
      {validation && <p id={errorId} className="fq-field-error" role="status">{t(validation.message)}</p>}
      <div className="fq-editor-actions">
        <button className="fq-editor-button" type="button" disabled={Boolean(validation) || !changed} onClick={apply}>
          {t('Appliquer la validation')}
        </button>
        <button className="fq-editor-button" type="button" onClick={onCancel}>{t('Annuler la saisie')}</button>
        {validator && (
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={() => onApply()}>
            {t('Retirer la validation')}
          </button>
        )}
      </div>
    </fieldset>
  );
}

function getValidatorError(type: ValidatorType, draft: Record<ValidatorField, string>, validator?: Validator): {
  fields: readonly ValidatorField[];
  message: string;
} | undefined {
  if (type === 'text' || type === 'answercount') {
    const limits = validatorDefinitions[type].fields;
    const fields = limits.filter((field) => (
      draft[field] !== '' && (!/^\d+$/.test(draft[field]) || !Number.isSafeInteger(Number(draft[field])))
    ));
    if (fields.length) return { fields, message: 'Saisissez un nombre entier positif ou nul.' };
    const [minimum, maximum] = limits.map((field) => Number(draft[field]));
    if (!minimum && !maximum && !(type === 'text' && validator?.allowDigits === false)) {
      return { fields: limits, message: type === 'text'
        ? 'Renseignez au moins une longueur supérieure à zéro.' : 'Renseignez au moins une limite supérieure à zéro.' };
    }
    if (maximum && minimum > maximum) {
      return { fields: limits, message: type === 'text'
        ? 'La longueur minimale doit être inférieure ou égale à la longueur maximale.' : 'Le nombre minimal doit être inférieur ou égal au nombre maximal.' };
    }
  }
  if (type === 'numeric') {
    const limits = validatorDefinitions.numeric.fields;
    const fields = limits.filter((field) => draft[field] !== '' && (
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(draft[field]) || !Number.isFinite(Number(draft[field]))
    ));
    if (fields.length) return { fields, message: 'Saisissez un nombre valide.' };
    if (draft.minValue !== '' && draft.maxValue !== '' && Number(draft.minValue) > Number(draft.maxValue)) {
      return { fields: limits, message: 'La valeur minimale doit être inférieure ou égale à la valeur maximale.' };
    }
  }
  if (type === 'regex') {
    if (!draft.regex) return { fields: ['regex'], message: 'Saisissez une expression régulière.' };
    try {
      new RegExp(draft.regex);
    } catch {
      return { fields: ['regex'], message: 'Cette expression régulière est invalide.' };
    }
  }
  if (type === 'expression' && !new ConditionsParser().parseExpression(draft.expression.trim())) {
    return { fields: ['expression'], message: 'Saisissez une expression SurveyJS valide.' };
  }
}
