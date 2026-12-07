import { useId, useState } from 'react';
import { ConditionsParser } from 'survey-core';
import { getSurveyText, isEditableText } from './question-types.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

export function InputExpressionSetting({ label, value, references, onChange }: {
  label: string;
  value: unknown;
  references: SurveyReferenceOptions;
  onChange: (value?: string) => void;
}) {
  const errorId = useId();
  const initial = getSurveyText(value);
  const [draft, setDraft] = useState(initial);
  const expression = draft.trim();
  const readOnly = !isEditableText(value);
  const invalid = !readOnly && Boolean(expression && !new ConditionsParser().parseExpression(expression));
  const canApply = !readOnly && !invalid && expression !== initial;

  return (
    <div className="fq-editor-fields">
      <SurveyReferenceField label={label} rows={2} value={draft} references={references} readOnly={readOnly}
        invalid={invalid || undefined} describedBy={invalid ? errorId : undefined}
        onChange={setDraft}
      />
      {invalid && <p className="fq-field-error" id={errorId} role="status">Saisissez une expression SurveyJS valide.</p>}
      {!readOnly && (
        <button className="fq-editor-button" type="button" disabled={!canApply} onClick={() => {
          onChange(expression || undefined);
          setDraft(expression);
        }}>
          Appliquer · {label}
        </button>
      )}
    </div>
  );
}
