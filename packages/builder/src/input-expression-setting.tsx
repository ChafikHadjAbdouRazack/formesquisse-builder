import { useId, useState } from 'react';
import { ConditionsParser } from 'survey-core';
import { useEditorLocalization } from './editor-localization.js';
import { getSurveyText, isEditableText } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

export function ExpressionSettings({ definition, fields, references, onChange }: {
  definition: SurveyObject;
  fields: readonly (readonly [property: string, label: string])[];
  references: SurveyReferenceOptions;
  onChange: (changes: SurveyObject) => void;
}) {
  return fields.map(([property, label]) => (
    <InputExpressionSetting propertyKey={property} key={property} label={label} value={definition[property]} references={references}
      onChange={(value) => onChange({ [property]: value })} />
  ));
}

export function InputExpressionSetting({ propertyKey, label, value, references, onChange }: {
  propertyKey?: string;
  label: string;
  value: unknown;
  references: SurveyReferenceOptions;
  onChange: (value?: string) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const initial = getSurveyText(value);
  const [draft, setDraft] = useState(initial);
  const expression = draft.trim();
  const readOnly = !isEditableText(value);
  const invalid = !readOnly && Boolean(expression && !new ConditionsParser().parseExpression(expression));
  const canApply = !readOnly && !invalid && expression !== initial;

  return (
    <div data-fq-property={propertyKey} className="fq-editor-fields">
      <SurveyReferenceField label={t(label)} rows={2} value={draft} references={references} readOnly={readOnly}
        invalid={invalid || undefined} describedBy={invalid ? errorId : undefined}
        onChange={setDraft}
      />
      {invalid && <p className="fq-field-error" id={errorId} role="status">{t('Saisissez une expression SurveyJS valide.')}</p>}
      {!readOnly && (
        <button className="fq-editor-button" type="button" disabled={!canApply} onClick={() => {
          onChange(expression || undefined);
          setDraft(expression);
        }}>
          {t('Appliquer · {0}', t(label))}
        </button>
      )}
    </div>
  );
}
