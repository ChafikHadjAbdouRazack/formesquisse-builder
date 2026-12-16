import { useId, useRef, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { InputExpressionSetting } from './input-expression-setting.js';
import { isEditableText, isNumericInput } from './question-types.js';
import type { CommentQuestion, RangeQuestion } from './question-types.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

const formatDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long', timeZone: 'UTC' });

export function SelectSetting({ propertyKey, label, value, options, onChange }: {
  propertyKey?: string;
  label: string;
  value: unknown;
  options: Record<string, string>;
  onChange: (value: string) => void;
}) {
  const { t } = useEditorLocalization();
  const normalized = typeof value === 'string' ? Object.keys(options).find((key) => key.toLowerCase() === value.toLowerCase()) : undefined;
  return (
    <label data-fq-property={propertyKey}>
      {label}
      <select value={normalized ?? ''} onChange={(event) => onChange(event.target.value)}>
        {!normalized && <option value="" disabled>{t('Valeur importée dans le JSON')}</option>}
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{t(text)}</option>)}
      </select>
    </label>
  );
}

export function CommentSettings({ question, onChange }: {
  question: CommentQuestion;
  onChange: (question: CommentQuestion) => void;
}) {
  const { t } = useEditorLocalization();
  return (
    <>
      <IntegerSetting propertyKey="rows"
        label={t('Nombre de lignes')}
        value={question.rows}
        placeholder="4"
        onChange={(rows) => onChange({ ...question, rows })}
      />
      <IntegerSetting propertyKey="maxLength"
        label={t('Nombre maximal de caractères')}
        value={question.maxLength}
        placeholder={t('Sans limite')}
        onChange={(maxLength) => onChange({ ...question, maxLength })}
      />
    </>
  );
}

export function IntegerSetting({ propertyKey, label, value, placeholder, min = 1, max, onChange }: {
  propertyKey?: string;
  label: string;
  value?: number;
  placeholder: string;
  min?: number;
  max?: number;
  onChange: (value?: number) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);

  return (
    <div data-fq-property={propertyKey}>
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
        {max === undefined ? t('Saisissez un entier supérieur ou égal à {0}.', min) : t('Saisissez un entier entre {0} et {1}.', min, max)}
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
  const { t } = useEditorLocalization();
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
            <label data-fq-property={bound}>
              {t(label)}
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
            {fieldError && <p className="fq-field-error" id={errorId} role="status">{t(fieldError)}</p>}
            <InputExpressionSetting propertyKey={property} label={expressionLabel} value={expression} references={references} onChange={(next) => {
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
