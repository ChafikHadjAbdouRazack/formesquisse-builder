import { useId, useState } from 'react';
import { conditionOperators, createConditionExpression, getConditionOperators, questionConditionLabels } from './question-conditions.js';
import type { ConditionOperator, EditableCondition, QuestionConditionProperty } from './question-conditions.js';
import { getChoiceText, getChoiceValue, getQuestionTitle, isChoiceQuestion } from './question-types.js';
import type { Question } from './question-types.js';

export interface ConditionSource {
  question: Question;
  pageTitle: string;
  unavailable?: string;
}

const emptyDraft = { sourceName: '', operator: 'equal' as ConditionOperator, value: '' };
const conditionControls = {
  visibleIf: { source: 'Question source', apply: 'Appliquer la condition', remove: 'Retirer la condition' },
  requiredIf: {
    source: 'Question qui rend la réponse obligatoire',
    apply: 'Appliquer la condition d’obligation',
    remove: 'Retirer la condition d’obligation',
  },
  enableIf: {
    source: 'Question qui autorise la saisie',
    apply: 'Appliquer la condition de modification',
    remove: 'Retirer la condition de modification',
  },
};

export function ConditionSettings({ question, property, condition, sources, localToPanel, onChange }: {
  question: Question;
  property: QuestionConditionProperty;
  condition?: EditableCondition;
  sources: ConditionSource[];
  localToPanel?: boolean;
  onChange: (expression?: string) => void;
}) {
  const errorId = useId();
  const [draft, setDraft] = useState(() => condition
    ? { sourceName: condition.source.name, operator: condition.operator, value: condition.value }
    : emptyDraft);
  const sourceOption = sources.find(({ question: source }) => source.name === draft.sourceName);
  const source = sourceOption?.question;
  const controls = conditionControls[property];
  const currentExpression = question[property];
  const hasCondition = currentExpression !== undefined && currentExpression !== '';
  const expression = source && !sourceOption.unavailable
    ? createConditionExpression({ source, operator: draft.operator, value: draft.value, localToPanel })
    : undefined;
  const savedExpression = condition && createConditionExpression(condition);
  const hasInvalidValue = Boolean(draft.value.trim() && !expression && !sourceOption?.unavailable);

  function selectSource(name: string) {
    const next = sources.find(({ question: candidate }) => candidate.name === name);
    if (next && !next.unavailable) {
      setDraft({ sourceName: name, operator: getConditionOperators(next.question)[0], value: '' });
    }
  }

  return (
    <fieldset className="fq-condition-properties fq-editor-fields">
      <legend>{questionConditionLabels[property]}</legend>
      {hasCondition && !condition ? (
        <>
          <p className="fq-editor-hint">Cette expression SurveyJS est en lecture seule.</p>
          <code className="fq-condition-expression">
            {typeof currentExpression === 'string' ? currentExpression : JSON.stringify(currentExpression)}
          </code>
        </>
      ) : sources.length === 0 ? (
        <p className="fq-editor-hint">Ajoutez une question source compatible pour créer une condition.</p>
      ) : (
        <>
          <label>
            {controls.source}
            <select value={draft.sourceName} onChange={(event) => selectSource(event.target.value)}>
              <option value="" disabled>Choisir une question</option>
              {sources.map(({ question: candidate, pageTitle, unavailable }) => {
                const title = getQuestionTitle(candidate);
                const sharedLabel = sources.some((other) => other.question !== candidate
                  && other.pageTitle === pageTitle && getQuestionTitle(other.question) === title);
                return (
                  <option key={candidate.name} value={candidate.name} disabled={Boolean(unavailable)}>
                    {title}{sharedLabel && ` (${candidate.name})`} · {pageTitle}{unavailable && ` (${unavailable})`}
                  </option>
                );
              })}
            </select>
          </label>
          {source && (
            <>
              <label>
                Opérateur
                <select
                  value={draft.operator}
                  onChange={(event) => setDraft({ ...draft, operator: event.target.value as ConditionOperator })}
                >
                  {getConditionOperators(source).map((operator) => (
                    <option key={operator} value={operator}>{conditionOperators[operator].label}</option>
                  ))}
                </select>
              </label>
              <label>
                Valeur
                <ConditionValue
                  source={source}
                  value={draft.value}
                  errorId={hasInvalidValue ? errorId : undefined}
                  onChange={(value) => setDraft({ ...draft, value })}
                />
              </label>
              {hasInvalidValue && (
                <p className="fq-field-error" id={errorId} role="status">
                  Cette valeur ne peut pas être utilisée dans une condition SurveyJS.
                </p>
              )}
              <div className="fq-editor-actions">
                <button
                  className="fq-editor-button"
                  type="button"
                  disabled={!expression || expression === savedExpression}
                  onClick={() => expression && onChange(expression)}
                >
                  {controls.apply}
                </button>
                {hasCondition && (
                  <button
                    className="fq-editor-button fq-editor-danger"
                    type="button"
                    onClick={() => {
                      setDraft(emptyDraft);
                      onChange();
                    }}
                  >
                    {controls.remove}
                  </button>
                )}
              </div>
              {expression && expression === savedExpression && (
                <p className="fq-editor-hint" role="status">Condition appliquée.</p>
              )}
            </>
          )}
        </>
      )}
    </fieldset>
  );
}

function ConditionValue({ source, value, errorId, onChange }: {
  source: Question;
  value: string;
  errorId?: string;
  onChange: (value: string) => void;
}) {
  const field = { value, 'aria-invalid': Boolean(errorId), 'aria-describedby': errorId };
  if (isChoiceQuestion(source)) {
    return (
      <select {...field} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>Choisir une option</option>
        {source.choices?.map((choice) => {
          const choiceValue = String(getChoiceValue(choice));
          return <option key={choiceValue} value={choiceValue}>{getChoiceText(choice)}</option>;
        })}
      </select>
    );
  }
  if (source.type === 'comment') {
    return <textarea {...field} rows={2} onChange={(event) => onChange(event.target.value)} />;
  }
  if (source.type !== 'text') return null;
  return (
    <input
      {...field}
      type={source.inputType ?? 'text'}
      step={source.inputType === 'number' ? 'any' : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
