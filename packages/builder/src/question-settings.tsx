import { useId, useRef, useState } from 'react';
import type { Choice, ChoiceQuestion, CommentQuestion, RangeQuestion } from './question-types.js';

const formatDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long', timeZone: 'UTC' });

export function ChoiceSettings({ question, onChange, onAddChoice }: {
  question: ChoiceQuestion;
  onChange: (question: ChoiceQuestion) => void;
  onAddChoice: () => void;
}) {
  const addButton = useRef<HTMLButtonElement>(null);

  function updateLabel(choice: Choice, text: string) {
    if (text === choice.text) return;
    onChange({ ...question, choices: question.choices.map((current) => current === choice ? { ...current, text } : current) });
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>Options</legend>
      {question.choices.length === 0 && <small className="fq-editor-hint">Ajoutez une option pour permettre la saisie.</small>}
      {question.choices.map((choice, index) => (
        <div className="fq-choice-property" key={choice.value}>
          <label>
            Option {index + 1}
            <input
              value={choice.text}
              onChange={(event) => updateLabel(choice, event.target.value)}
              onBlur={(event) => updateLabel(choice, event.target.value.trim())}
            />
          </label>
          <div className="fq-choice-actions">
            <small>Valeur <code>{choice.value}</code></small>
            <button
              className="fq-editor-button fq-editor-danger"
              type="button"
              aria-label={`Supprimer l’option ${index + 1}`}
              onClick={() => {
                addButton.current?.focus();
                onChange({ ...question, choices: question.choices.filter((current) => current !== choice) });
              }}
            >
              Supprimer
            </button>
          </div>
        </div>
      ))}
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

function IntegerSetting({ label, value, placeholder, onChange }: {
  label: string;
  value?: number;
  placeholder: string;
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
          min={1}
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
      {invalid && <p className="fq-field-error" id={errorId} role="status">Saisissez un entier supérieur ou égal à 1.</p>}
    </div>
  );
}

export function RangeSettings({ question, onChange }: {
  question: RangeQuestion;
  onChange: (question: RangeQuestion) => void;
}) {
  const errorId = useId();
  const minRef = useRef<HTMLInputElement>(null);
  const maxRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<{ bound: 'min' | 'max'; message: string }>();
  const isDate = question.inputType === 'date';

  function updateBounds(bound: 'min' | 'max') {
    const min = minRef.current!;
    const max = maxRef.current!;
    const invalidBound = min.validity.badInput ? 'min' : max.validity.badInput ? 'max' : undefined;
    if (invalidBound) {
      setError({ bound: invalidBound, message: isDate ? 'Saisissez une date valide.' : 'Saisissez un nombre valide.' });
      return;
    }
    if (min.valueAsNumber > max.valueAsNumber) {
      setError({ bound, message: 'Le minimum doit être inférieur ou égal au maximum.' });
      return;
    }

    setError(undefined);
    onChange({
      ...question,
      min: min.value || undefined,
      max: max.value || undefined,
      minErrorText: isDate && min.value ? `Choisissez une date à partir du ${formatDate.format(min.valueAsNumber)}.` : undefined,
      maxErrorText: isDate && max.value ? `Choisissez une date jusqu’au ${formatDate.format(max.valueAsNumber)}.` : undefined,
    });
  }

  return (
    <>
      {([
        { bound: 'min', label: isDate ? 'Date minimale' : 'Minimum', ref: minRef },
        { bound: 'max', label: isDate ? 'Date maximale' : 'Maximum', ref: maxRef },
      ] as const).map(({ bound, label, ref }) => {
        const fieldError = error?.bound === bound ? error.message : undefined;

        return (
          <div key={bound}>
            <label>
              {label}
              <input
                ref={ref}
                type={question.inputType}
                step={isDate ? undefined : 'any'}
                defaultValue={question[bound]}
                aria-invalid={Boolean(fieldError) || undefined}
                aria-describedby={fieldError ? errorId : undefined}
                onChange={() => updateBounds(bound)}
              />
            </label>
            {fieldError && <p className="fq-field-error" id={errorId} role="status">{fieldError}</p>}
          </div>
        );
      })}
    </>
  );
}
