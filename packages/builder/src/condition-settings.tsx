import { useId, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { conditionOperators, createConditionExpression, getComparisonOperators, questionConditionLabels } from './question-conditions.js';
import type { ComposedCondition, ConditionOperator, ConditionReference, EditableCondition, QuestionConditionProperty } from './question-conditions.js';
import { getChoiceText, getChoiceValue, getQuestionTitle, isChoiceQuestion } from './question-types.js';
import type { Question } from './question-types.js';

export interface ConditionSource {
  question: Question;
  pageTitle: string;
  value: string;
  localToPanel?: boolean;
  unavailable?: string;
  reference?: ConditionReference;
  title?: string;
}

export interface ConditionDraft {
  sourceName: string;
  operator: ConditionOperator;
  value: string;
  valueType?: EditableCondition['valueType'];
}

export const emptyCondition: ConditionDraft = { sourceName: '', operator: 'equal', value: '' };

export function draftFromCondition(condition: EditableCondition, sources: ConditionSource[]): ConditionDraft {
  const source = sources.find((option) => option.question === condition.source
    && option.reference === condition.reference && Boolean(option.localToPanel) === Boolean(condition.localToPanel));
  return { sourceName: source?.value ?? '', operator: condition.operator, value: condition.value, valueType: condition.valueType };
}

export function conditionFromDraft(draft: ConditionDraft, sources: ConditionSource[]): EditableCondition | undefined {
  const source = sources.find((option) => option.value === draft.sourceName);
  if (!source || source.unavailable) return;
  return {
    source: source.question, localToPanel: source.localToPanel, reference: source.reference,
    operator: draft.operator, value: draft.value, valueType: draft.valueType,
  };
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
  const { t } = useEditorLocalization();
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
    <fieldset data-fq-property={property} className="fq-condition-properties fq-editor-fields">
      <legend>{t(questionConditionLabels[property])}</legend>
      {hasCondition && (!condition || editInRules) ? (
        <>
          {!condition && <p className="fq-editor-hint">{t('Cette expression SurveyJS est en lecture seule.')}</p>}
          <code className="fq-condition-expression">
            {typeof currentExpression === 'string' ? currentExpression : JSON.stringify(currentExpression)}
          </code>
          {editInRules && onOpenRules && (
            <button className="fq-editor-button" type="button" onClick={onOpenRules}>{t('Modifier dans Règles')}</button>
          )}
        </>
      ) : sources.length === 0 ? (
        <p className="fq-editor-hint">{t('Ajoutez une question source compatible pour créer une condition.')}</p>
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
                  {t(controls.apply)}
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
                    {t(controls.remove)}
                  </button>
                )}
              </div>
              {expression && expression === savedExpression && (
                <p className="fq-editor-hint" role="status">{t('Condition appliquée.')}</p>
              )}
            </>
          )}
        </>
      )}
    </fieldset>
  );
}

export function ConditionFields({ draft, sources, sourceLabel = 'Question source', expanded, onChange }: {
  draft: ConditionDraft;
  sources: ConditionSource[];
  sourceLabel?: string;
  expanded?: boolean;
  onChange: (draft: ConditionDraft) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const selected = sources.find((option) => option.value === draft.sourceName);
  const source = selected?.question;
  const condition = conditionFromDraft(draft, sources);
  const hasInvalidValue = Boolean(draft.value.trim() && condition && !createConditionExpression(condition));
  const operators = source ? getComparisonOperators(source, draft.valueType) : [];
  const valueSource = source && draft.valueType === 'number' ? { ...source, type: 'text' as const, inputType: 'number' as const } : source;

  return (
    <>
      <label>
        {expanded ? t('Source de la règle') : t(sourceLabel)}
        <select value={draft.sourceName} onChange={(event) => {
          const next = sources.find(({ value }) => value === event.target.value);
          if (!next) return;
          const valueType = next.reference?.dynamicValue ? 'number' : undefined;
          onChange({ sourceName: next.value, operator: getComparisonOperators(next.question, valueType)[0], value: '', valueType });
        }}>
          <option value="" disabled>{expanded ? t('Choisir une source') : t('Choisir une question')}</option>
          {sources.map(({ question, pageTitle, value, unavailable, title = getQuestionTitle(question), reference, localToPanel }) => {
            const sharedLabel = sources.some((other) => other.question !== question
              && other.pageTitle === pageTitle && getQuestionTitle(other.question) === title);
            return (
              <option key={value} value={value} disabled={Boolean(unavailable)}>
                {title}{sharedLabel && !reference && ' (' + question.name + ')'} · {pageTitle}
                {(reference || expanded && localToPanel) && ' · {' + value + '}'}{unavailable && ' (' + t(unavailable) + ')'}
              </option>
            );
          })}
        </select>
      </label>
      {valueSource && (
        <>
          {selected?.reference?.dynamicValue && (
            <label>
              {t('Type de valeur')}
              <select value={draft.valueType} onChange={(event) => {
                const valueType = event.target.value as EditableCondition['valueType'];
                const nextOperators = getComparisonOperators(selected.question, valueType);
                onChange({
                  ...draft, valueType, value: '',
                  operator: nextOperators.includes(draft.operator) ? draft.operator : nextOperators[0],
                });
              }}>
                <option value="number">{t('Nombre')}</option>
                <option value="string">{t('Texte')}</option>
                <option value="boolean">{t('Vrai / Faux')}</option>
              </select>
            </label>
          )}
          <label>
            {t('Opérateur')}
            <select
              value={draft.operator}
              onChange={(event) => onChange({ ...draft, operator: event.target.value as ConditionOperator })}
            >
              {operators.map((operator) => (
                <option key={operator} value={operator}>{t(conditionOperators[operator].label)}</option>
              ))}
            </select>
          </label>
          <label>
            {t('Valeur')}
            <ConditionValue
              source={valueSource}
              boolean={draft.valueType === 'boolean'}
              value={draft.value}
              errorId={hasInvalidValue ? errorId : undefined}
              onChange={(value) => onChange({ ...draft, value })}
            />
          </label>
        </>
      )}
      {selected?.unavailable && <p className="fq-field-error">{t('Source indisponible ({0}).', t(selected.unavailable))}</p>}
      {hasInvalidValue && (
        <p className="fq-field-error" id={errorId} role="status">
          {t('Cette valeur ne peut pas être utilisée dans une condition SurveyJS.')}
        </p>
      )}
    </>
  );
}

function ConditionValue({ source, value, errorId, boolean, onChange }: {
  source: Question;
  value: string;
  errorId?: string;
  boolean?: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useEditorLocalization();
  const field = { value, 'aria-invalid': Boolean(errorId), 'aria-describedby': errorId };
  if (boolean) {
    return (
      <select {...field} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>{t('Choisir une valeur')}</option>
        <option value="true">{t('Vrai')}</option>
        <option value="false">{t('Faux')}</option>
      </select>
    );
  }
  if (isChoiceQuestion(source)) {
    return (
      <select {...field} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>{t('Choisir une option')}</option>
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
