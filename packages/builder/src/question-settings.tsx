import { useId, useRef, useState } from 'react';
import { InputExpressionSetting } from './input-expression-setting.js';
import { getChoiceText, getChoiceValue, getSurveyText, isEditableText, isNumericInput } from './question-types.js';
import type { Choice, ChoiceQuestion, CommentQuestion, RangeQuestion } from './question-types.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

const formatDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long', timeZone: 'UTC' });

export function SelectSetting({ label, value, options, onChange }: {
  label: string;
  value: unknown;
  options: Record<string, string>;
  onChange: (value: string) => void;
}) {
  const normalized = typeof value === 'string' ? Object.keys(options).find((key) => key.toLowerCase() === value.toLowerCase()) : undefined;
  return (
    <label>
      {label}
      <select value={normalized ?? ''} onChange={(event) => onChange(event.target.value)}>
        {!normalized && <option value="" disabled>Valeur importée dans le JSON</option>}
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

export function ChoiceSettings({ question, onChange, onAddChoice, onRemoveChoice }: {
  question: ChoiceQuestion;
  onChange: (question: ChoiceQuestion) => void;
  onAddChoice: () => void;
  onRemoveChoice: (choice: Choice, restoreFocus: () => void) => void;
}) {
  const addButton = useRef<HTMLButtonElement>(null);
  const initialLabel = useRef('');
  const choices = question.choices ?? [];
  const imagePicker = question.type === 'imagepicker';

  function updateChoice(choice: Choice, property: 'text' | 'imageLink', value: string) {
    const definition = typeof choice === 'object' ? choice : { value: choice };
    const previous = typeof choice === 'object' ? choice[property] : undefined;
    if (value === (property === 'text' && typeof previous !== 'string' ? getChoiceText(choice) : previous)) return;
    onChange({ ...question, choices: choices.map((current) => current === choice ? { ...definition, [property]: value } : current) });
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>Options</legend>
      {choices.length === 0 && <small className="fq-editor-hint">Ajoutez une option pour permettre la saisie.</small>}
      {choices.map((choice, index) => {
        const imageLink = typeof choice === 'object' ? choice.imageLink : undefined;
        const imageAddress = getSurveyText(imageLink);
        return (
          <div className="fq-choice-property" key={String(getChoiceValue(choice))}>
            <label>
              {imagePicker ? `Libellé de l’image ${index + 1}` : `Option ${index + 1}`}
              <input
                value={typeof choice === 'object' && typeof choice.text === 'string' ? choice.text : getChoiceText(choice)}
                readOnly={typeof choice === 'object' && !isEditableText(choice.text)}
                onFocus={(event) => { initialLabel.current = event.currentTarget.value; }}
                onChange={(event) => updateChoice(choice, 'text', event.target.value)}
                onBlur={(event) => {
                  if (event.currentTarget.value !== initialLabel.current) {
                    updateChoice(choice, 'text', event.currentTarget.value.trim());
                  }
                }}
              />
            </label>
            {imagePicker && (
              <label>
                Adresse de l’image {index + 1}
                <input
                  inputMode="url"
                  spellCheck={false}
                  defaultValue={imageAddress}
                  readOnly={!isEditableText(imageLink)}
                  onBlur={({ currentTarget: input }) => {
                    if (input.value === imageAddress) return;
                    input.value = input.value.trim();
                    updateChoice(choice, 'imageLink', input.value);
                  }}
                />
              </label>
            )}
            <div className="fq-choice-actions">
              <small>Valeur <code>{String(getChoiceValue(choice))}</code></small>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                aria-label={`Supprimer l’option ${index + 1}`}
                onClick={() => onRemoveChoice(choice, () => addButton.current?.focus())}
              >
                Supprimer
              </button>
            </div>
          </div>
        );
      })}
      <button className="fq-editor-button" type="button" ref={addButton} onClick={onAddChoice}>
        Ajouter une option
      </button>
    </fieldset>
  );
}

export function CommentSettings({ question, onChange }: {
  question: CommentQuestion;
  onChange: (question: CommentQuestion) => void;
}) {
  return (
    <>
      <IntegerSetting
        label="Nombre de lignes"
        value={question.rows}
        placeholder="4"
        onChange={(rows) => onChange({ ...question, rows })}
      />
      <IntegerSetting
        label="Nombre maximal de caractères"
        value={question.maxLength}
        placeholder="Sans limite"
        onChange={(maxLength) => onChange({ ...question, maxLength })}
      />
    </>
  );
}

export function IntegerSetting({ label, value, placeholder, min = 1, max, onChange }: {
  label: string;
  value?: number;
  placeholder: string;
  min?: number;
  max?: number;
  onChange: (value?: number) => void;
}) {
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);

  return (
    <div>
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          defaultValue={value}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onChange={({ currentTarget: input }) => {
            const valid = input.validity.valid && (!input.value || Number.isSafeInteger(input.valueAsNumber));
            setInvalid(!valid);
            if (valid) onChange(input.value ? input.valueAsNumber : undefined);
          }}
        />
      </label>
      {invalid && <p className="fq-field-error" id={errorId} role="status">
        {max === undefined ? `Saisissez un entier supérieur ou égal à ${min}.` : `Saisissez un entier entre ${min} et ${max}.`}
      </p>}
    </div>
  );
}

export function RangeSettings({ question, references, onChange }: {
  question: RangeQuestion;
  references: SurveyReferenceOptions;
  onChange: (question: RangeQuestion, fromInput?: boolean) => void;
}) {
  const errorId = useId();
  const minRef = useRef<HTMLInputElement>(null);
  const maxRef = useRef<HTMLInputElement>(null);
  const editedBounds = useRef(new Set<'min' | 'max'>());
  const [error, setError] = useState<{ bound: 'min' | 'max'; message: string }>();
  const isDate = question.inputType === 'date';
  const numeric = isNumericInput(question.inputType);

  function updateBounds(bound: 'min' | 'max') {
    editedBounds.current.add(bound);
    const min = minRef.current!;
    const max = maxRef.current!;
    const invalidBound = min.validity.badInput ? 'min' : max.validity.badInput ? 'max' : undefined;
    if (invalidBound) {
      setError({ bound: invalidBound, message: numeric ? 'Saisissez un nombre valide.' : 'Saisissez une date ou une heure valide.' });
      return;
    }
    if (!min.readOnly && !max.readOnly && min.valueAsNumber > max.valueAsNumber) {
      setError({ bound, message: 'Le minimum doit être inférieur ou égal au maximum.' });
      return;
    }

    setError(undefined);
    const next = { ...question };
    for (const [key, input] of [['min', min], ['max', max]] as const) {
      if (input.readOnly || !editedBounds.current.has(key) || input.value === String(question[key] ?? '')) continue;
      next[key] = input.value || undefined;
      if (!isDate) continue;

      const messageKey = key === 'min' ? 'minErrorText' : 'maxErrorText';
      const dateError = (value: number) => {
        if (!Number.isFinite(value)) return;
        const day = formatDate.format(value);
        return key === 'min' ? `Choisissez une date à partir du ${day}.` : `Choisissez une date jusqu’au ${day}.`;
      };
      if (question[messageKey] === undefined || question[messageKey] === dateError(Date.parse(String(question[key])))) {
        next[messageKey] = dateError(input.valueAsNumber);
      }
    }
    editedBounds.current.clear();
    onChange(next, true);
  }

  return (
    <>
      {([
        { bound: 'min', label: isDate ? 'Date minimale' : 'Minimum', ref: minRef, property: 'minValueExpression', expressionLabel: 'Minimum calculé' },
        { bound: 'max', label: isDate ? 'Date maximale' : 'Maximum', ref: maxRef, property: 'maxValueExpression', expressionLabel: 'Maximum calculé' },
      ] as const).map(({ bound, label, ref, property, expressionLabel }) => {
        const value = question[bound];
        const editable = isEditableText(value) || Number.isFinite(value);
        const legacyExpression = typeof value === 'string' && value.startsWith('=');
        const expression = question[property] ?? (legacyExpression ? value.slice(1) : undefined);
        const fieldError = error?.bound === bound ? error.message : undefined;

        return (
          <div key={bound}>
            <label>
              {label}
              <input
                ref={ref}
                key={String(expression ?? '')}
                type={numeric ? 'number' : question.inputType}
                step={numeric ? 'any' : undefined}
                defaultValue={editable && !legacyExpression ? value : undefined}
                readOnly={!editable || Boolean(expression) || legacyExpression}
                aria-invalid={Boolean(fieldError) || undefined}
                aria-describedby={fieldError ? errorId : undefined}
                onChange={() => updateBounds(bound)}
              />
            </label>
            {fieldError && <p className="fq-field-error" id={errorId} role="status">{fieldError}</p>}
            <InputExpressionSetting label={expressionLabel} value={expression} references={references} onChange={(next) => {
              setError(undefined);
              editedBounds.current.delete(bound);
              onChange({ ...question, [bound]: legacyExpression ? undefined : value, [property]: next });
            }} />
          </div>
        );
      })}
    </>
  );
}
