import { useId, useRef, useState } from 'react';
import { ConditionsParser } from 'survey-core';
import { RangeSettings } from './question-settings.js';
import { getSurveyText, isEditableText, isNumericInput, isRangeQuestion, isSurveyObject, supportsTextValidators } from './question-types.js';
import type { Question, SurveyObject } from './question-types.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

type MessageProperty = 'requiredErrorText' | 'minErrorText' | 'maxErrorText';

export function ValidationSettings({ question, references, onChange }: {
  question: Question;
  references: SurveyReferenceOptions;
  onChange: (question: Question, fromInput?: boolean) => void;
}) {
  function messageField(property: MessageProperty, label: string) {
    return (
      <label>
        {label}
        <input
          value={getSurveyText(question[property])}
          readOnly={!isEditableText(question[property])}
          onChange={(event) => onChange({ ...question, [property]: event.target.value || undefined }, true)}
        />
        {!isEditableText(question[property]) && <small>Message importé conservé dans le JSON.</small>}
      </label>
    );
  }

  return (
    <div className="fq-editor-fields">
      {messageField('requiredErrorText', 'Message pour une réponse manquante')}
      {isRangeQuestion(question) && isNumericInput(question.inputType) && (
        <fieldset className="fq-option-properties">
          <legend>Plage numérique</legend>
          <RangeSettings key={question.inputType} question={question} references={references} onChange={onChange} />
          {messageField('minErrorText', 'Message sous le minimum')}
          {messageField('maxErrorText', 'Message au-dessus du maximum')}
        </fieldset>
      )}
      {supportsTextValidators(question) && (
        <TextValidationSettings
          value={question.validators}
          onChange={(validators) => onChange({ ...question, validators })}
        />
      )}
    </div>
  );
}

const textValidators = {
  text: { label: 'Longueur du texte', fields: ['minLength', 'maxLength'] },
  regex: { label: 'Expression régulière', fields: ['regex'] },
  email: { label: 'Adresse électronique', fields: [] },
  expression: { label: 'Condition de validation', fields: ['expression'] },
} as const;

const inputLabels = {
  minLength: 'Longueur minimale',
  maxLength: 'Longueur maximale',
  regex: 'Expression régulière',
  expression: 'La réponse est valide si',
  text: 'Message si la réponse est invalide',
} as const;

type ValidatorType = keyof typeof textValidators;
type ValidatorField = keyof typeof inputLabels;
type TextValidator = SurveyObject & { type: ValidatorType };
const validatorTypes = Object.keys(textValidators) as ValidatorType[];
const validatorFields = Object.keys(inputLabels) as ValidatorField[];

function isValidatorType(type: unknown): type is ValidatorType {
  return typeof type === 'string' && Object.hasOwn(textValidators, type);
}

function isEditableValidator(value: unknown): value is TextValidator {
  if (!isSurveyObject(value) || !isValidatorType(value.type) || !isEditableText(value.text)) return false;
  const fields: readonly ValidatorField[] = textValidators[value.type].fields;
  if (Object.keys(value).some((key) => key !== 'type' && key !== 'text' && !fields.includes(key as ValidatorField))) return false;
  return fields.every((field) => {
    const setting = value[field];
    if (setting === undefined) return true;
    if (field === 'regex' || field === 'expression') return typeof setting === 'string';
    return typeof setting === 'number' && Number.isSafeInteger(setting) && setting >= 0;
  });
}

export function TextValidationSettings({ value, references, onChange }: {
  value: unknown;
  references?: SurveyReferenceOptions;
  onChange: (validators: unknown[] | undefined) => void;
}) {
  const [editing, setEditing] = useState<number | ValidatorType>();
  const addField = useRef<HTMLSelectElement>(null);
  if (value !== undefined && !Array.isArray(value)) {
    return <p className="fq-editor-hint">La configuration des validateurs importés est conservée dans le JSON.</p>;
  }

  const validators: unknown[] = value ?? [];
  const types = references ? validatorTypes : validatorTypes.filter((type) => type !== 'expression');
  const current = typeof editing === 'number' ? validators[editing] : undefined;
  const selected = isEditableValidator(current) ? current : undefined;
  const type = selected?.type ?? (typeof editing === 'string' ? editing : undefined);

  function closeEditor() {
    setEditing(undefined);
    addField.current?.focus();
  }

  function changeValidator(next?: TextValidator) {
    const updated = [...validators];
    if (typeof editing === 'number') updated.splice(editing, 1, ...(next ? [next] : []));
    else if (next) updated.push(next);
    onChange(updated.length ? updated : undefined);
    closeEditor();
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{references ? 'Validations des cellules' : 'Longueur et format'}</legend>
      {validators.length > 0 && (
        <ul className="fq-validation-list">
          {validators.map((validator, index) => {
            const kind = isSurveyObject(validator) ? validator.type : undefined;
            const label = isValidatorType(kind) ? textValidators[kind].label : typeof kind === 'string' ? kind : 'Validation importée';
            return (
              <li key={index}>
                <span>{label}</span>
                {isEditableValidator(validator) && types.includes(validator.type) ? (
                  <button
                    className="fq-editor-button"
                    type="button"
                    aria-label={'Modifier la validation ' + (index + 1) + ' · ' + label}
                    aria-expanded={editing === index}
                    onClick={() => setEditing(index)}
                  >
                    Modifier
                  </button>
                ) : <small className="fq-editor-hint">Conservée dans le JSON</small>}
              </li>
            );
          })}
        </ul>
      )}
      <label>
        Ajouter une validation
        <select ref={addField} value="" onChange={(event) => setEditing(event.target.value as ValidatorType)}>
          <option value="" disabled>Choisir un type de validation</option>
          {types.map((kind) => <option value={kind} key={kind}>{textValidators[kind].label}</option>)}
        </select>
      </label>
      {type && (
        <TextValidatorEditor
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

function TextValidatorEditor({ type, validator, references, onApply, onCancel }: {
  type: ValidatorType;
  validator?: TextValidator;
  references?: SurveyReferenceOptions;
  onApply: (next?: TextValidator) => void;
  onCancel: () => void;
}) {
  const errorId = useId();
  const initial = Object.fromEntries(validatorFields.map((field) => [field, String(validator?.[field] ?? '')])) as Record<ValidatorField, string>;
  const [draft, setDraft] = useState(initial);
  const fields: ValidatorField[] = [...textValidators[type].fields, 'text'];
  const validation = getValidatorError(type, draft);
  const changed = !validator || fields.some((field) => draft[field] !== initial[field]);

  function apply() {
    if (validation || !changed) return;
    const next: TextValidator = { ...validator, type };
    for (const field of fields) {
      if (validator && draft[field] === initial[field]) continue;
      if (draft[field] === '') delete next[field];
      else next[field] = field === 'minLength' || field === 'maxLength' ? Number(draft[field]) : draft[field];
    }
    onApply(next);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{textValidators[type].label}</legend>
      {fields.map((field) => field === 'expression' && references ? (
        <SurveyReferenceField key={field} label={inputLabels[field]} value={draft[field]} rows={2} references={references}
          invalid={validation?.fields.includes(field) || undefined} describedBy={validation ? errorId : undefined}
          onChange={(expression) => setDraft({ ...draft, expression })} />
      ) : (
        <label key={field}>
          {inputLabels[field]}
          <input
            value={draft[field]}
            inputMode={field === 'minLength' || field === 'maxLength' ? 'numeric' : undefined}
            spellCheck={field === 'regex' ? false : undefined}
            placeholder={field === 'regex' ? 'Ex. ^[A-Z]{2}[0-9]{3}$' : undefined}
            aria-invalid={validation?.fields.includes(field) || undefined}
            aria-describedby={validation?.fields.includes(field) ? errorId : undefined}
            onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
          />
        </label>
      ))}
      {validation && <p id={errorId} className="fq-field-error" role="status">{validation.message}</p>}
      <div className="fq-editor-actions">
        <button className="fq-editor-button" type="button" disabled={Boolean(validation) || !changed} onClick={apply}>
          Appliquer la validation
        </button>
        <button className="fq-editor-button" type="button" onClick={onCancel}>Annuler la saisie</button>
        {validator && (
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={() => onApply()}>
            Retirer la validation
          </button>
        )}
      </div>
    </fieldset>
  );
}

function getValidatorError(type: ValidatorType, draft: Record<ValidatorField, string>): {
  fields: readonly ValidatorField[];
  message: string;
} | undefined {
  if (type === 'text') {
    const fields = textValidators.text.fields.filter((field) => (
      draft[field] !== '' && (!/^\d+$/.test(draft[field]) || !Number.isSafeInteger(Number(draft[field])))
    ));
    if (fields.length) return { fields, message: 'Saisissez un nombre entier positif ou nul.' };
    const minimum = Number(draft.minLength);
    const maximum = Number(draft.maxLength);
    if (!minimum && !maximum) {
      return { fields: textValidators.text.fields, message: 'Renseignez au moins une longueur supérieure à zéro.' };
    }
    if (maximum && minimum > maximum) {
      return { fields: textValidators.text.fields, message: 'La longueur minimale doit être inférieure ou égale à la longueur maximale.' };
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
