import { useId, useState } from 'react';
import { conditionOperators, createConditionExpression, getConditionOperators, questionConditionLabels } from './question-conditions.js';
import type { ComposedCondition, ConditionOperator, EditableCondition, QuestionConditionProperty } from './question-conditions.js';
import { getChoiceText, getChoiceValue, getQuestionTitle, isChoiceQuestion } from './question-types.js';
import type { Question } from './question-types.js';

export interface ConditionSource {
  question: Question;
  pageTitle: string;
  value: string;
  localToPanel?: boolean;
  unavailable?: string;
}

export interface ConditionDraft {
  sourceName: string;
  operator: ConditionOperator;
  value: string;
}

export const emptyCondition: ConditionDraft = { sourceName: '', operator: 'equal', value: '' };

export function draftFromCondition(condition: EditableCondition, sources: ConditionSource[]): ConditionDraft {
  const source = sources.find((option) => option.question === condition.source
    && Boolean(option.localToPanel) === Boolean(condition.localToPanel));
  return { sourceName: source?.value ?? '', operator: condition.operator, value: condition.value };
}

export function conditionFromDraft(draft: ConditionDraft, sources: ConditionSource[]): EditableCondition | undefined {
  const source = sources.find((option) => option.value === draft.sourceName);
  if (!source || source.unavailable) return;
  return { source: source.question, localToPanel: source.localToPanel, operator: draft.operator, value: draft.value };
}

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

export function ConditionSettings({ question, property, condition, sources, onChange, onOpenRules }: {
  question: Question;
  property: QuestionConditionProperty;
  condition?: ComposedCondition;
  sources: ConditionSource[];
  onChange: (expression?: string) => void;
  onOpenRules?: () => void;
}) {
  const simple = condition && !('children' in condition) ? condition : undefined;
  const savedDraft = simple && draftFromCondition(simple, sources);
  const [draft, setDraft] = useState(() => savedDraft ?? emptyCondition);
  const controls = conditionControls[property];
  const currentExpression = question[property];
  const hasCondition = currentExpression !== undefined && currentExpression !== '';
  const comparison = conditionFromDraft(draft, sources);
  const expression = comparison && createConditionExpression(comparison);
  const savedExpression = simple && createConditionExpression(simple);
  const editInRules = condition && !savedDraft?.sourceName;

  return (
    <fieldset className="fq-condition-properties fq-editor-fields">
      <legend>{questionConditionLabels[property]}</legend>
      {hasCondition && (!condition || editInRules) ? (
        <>
          {!condition && <p className="fq-editor-hint">Cette expression SurveyJS est en lecture seule.</p>}
          <code className="fq-condition-expression">
            {typeof currentExpression === 'string' ? currentExpression : JSON.stringify(currentExpression)}
          </code>
          {editInRules && onOpenRules && (
            <button className="fq-editor-button" type="button" onClick={onOpenRules}>Modifier dans Règles</button>
          )}
        </>
      ) : sources.length === 0 ? (
        <p className="fq-editor-hint">Ajoutez une question source compatible pour créer une condition.</p>
      ) : (
        <>
          <ConditionFields draft={draft} sources={sources} sourceLabel={controls.source} onChange={setDraft} />
          {draft.sourceName && (
            <>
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
                      setDraft(emptyCondition);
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

export function ConditionFields({ draft, sources, sourceLabel = 'Question source', onChange }: {
  draft: ConditionDraft;
  sources: ConditionSource[];
  sourceLabel?: string;
  onChange: (draft: ConditionDraft) => void;
}) {
  const errorId = useId();
  const selected = sources.find((option) => option.value === draft.sourceName);
  const source = selected?.question;
  const condition = conditionFromDraft(draft, sources);
  const hasInvalidValue = Boolean(draft.value.trim() && condition && !createConditionExpression(condition));

  return (
    <>
      <label>
        {sourceLabel}
        <select value={draft.sourceName} onChange={(event) => {
          const next = sources.find(({ value }) => value === event.target.value);
          if (next) onChange({ sourceName: next.value, operator: getConditionOperators(next.question)[0], value: '' });
        }}>
          <option value="" disabled>Choisir une question</option>
          {sources.map(({ question, pageTitle, value, unavailable }) => {
            const title = getQuestionTitle(question);
            const sharedLabel = sources.some((other) => other.question !== question
              && other.pageTitle === pageTitle && getQuestionTitle(other.question) === title);
            return (
              <option key={value} value={value} disabled={Boolean(unavailable)}>
                {title}{sharedLabel && ' (' + question.name + ')'} · {pageTitle}{unavailable && ' (' + unavailable + ')'}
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
              onChange={(event) => onChange({ ...draft, operator: event.target.value as ConditionOperator })}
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
              onChange={(value) => onChange({ ...draft, value })}
            />
          </label>
        </>
      )}
      {selected?.unavailable && <p className="fq-field-error">Question indisponible ({selected.unavailable}).</p>}
      {hasInvalidValue && (
        <p className="fq-field-error" id={errorId} role="status">
          Cette valeur ne peut pas être utilisée dans une condition SurveyJS.
        </p>
      )}
    </>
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
      type={source.inputType === 'range' ? 'number' : source.inputType ?? 'text'}
      step={source.inputType === 'number' || source.inputType === 'range' ? 'any' : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
