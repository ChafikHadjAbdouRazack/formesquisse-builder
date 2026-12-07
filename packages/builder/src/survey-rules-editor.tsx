import { useRef, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import type { ConditionSource } from './condition-settings.js';
import { createRuleExpression, getConditionQuestions, questionConditionLabels, questionConditionProperties } from './question-conditions.js';
import type { QuestionCondition, QuestionConditionProperty, QuestionConditions } from './question-conditions.js';
import { RuleCriteria, useRuleCriteria } from './rule-criteria.js';
import type { SurveyRuleTarget } from './survey-expressions.js';
import { getQuestionTitle } from './question-types.js';

export interface RuleSelection {
  targetId: string;
  property: QuestionConditionProperty;
}

const targetLabels = { page: 'Page', panel: 'Panneau', question: 'Question' };
const effectLabels = {
  visibleIf: 'Afficher',
  enableIf: 'Autoriser la saisie',
  requiredIf: 'Rendre obligatoire',
};

function searchable(text: string) {
  return text.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '');
}

export function SurveyRulesEditor({ targets, conditions, selection, version, getSources, onSelect, onChange, onOpenJson }: {
  targets: SurveyRuleTarget[];
  conditions: QuestionConditions;
  selection?: RuleSelection;
  version: number;
  getSources: (target: SurveyRuleTarget) => ConditionSource[];
  onSelect: (selection: RuleSelection) => void;
  onChange: (target: SurveyRuleTarget, property: QuestionConditionProperty, expression?: string) => void;
  onOpenJson?: () => void;
}) {
  const { t } = useEditorLocalization();
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const [query, setQuery] = useState('');
  const [savedTargetFilter, setTargetFilter] = useState('');
  const [effectFilter, setEffectFilter] = useState('');
  const target = targets.find(({ id }) => id === selection?.targetId);
  const property = selection?.property ?? 'visibleIf';
  const condition = target && conditions.get(target.definition)?.[property];
  const selectable = targets.filter((item) => item.editable || item === target);
  const existing = targets.flatMap((item) => questionConditionProperties.flatMap((effect) => {
    const rule = conditions.get(item.definition)?.[effect];
    return rule ? [{ target: item, effect, rule }] : [];
  }));
  const targetFilter = targets.some(({ id }) => id === savedTargetFilter) ? savedTargetFilter : '';
  const filtered = existing.filter(({ target: item, effect, rule }) => {
    if (targetFilter && item.id !== targetFilter || effectFilter && effect !== effectFilter) return false;
    const terms = [item.title, item.parentPath, item.definition.name, t(effectLabels[effect]),
      ...rule.references, ...rule.sources.map(getQuestionTitle)];
    return searchable(terms.join(' ')).includes(searchable(query.trim()));
  });

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel">
        <h2>{t('Règles du formulaire')}</h2>
        {existing.length > 0 && (
          <div className="fq-rule-filters fq-editor-fields">
            <label>
              {t('Rechercher une règle')}
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <label>
              {t('Filtrer par cible')}
              <select value={targetFilter} onChange={(event) => setTargetFilter(event.target.value)}>
                <option value="">{t('Toutes les cibles')}</option>
                {targets.map((item) => <option key={item.id} value={item.id}>{targetLabel(item, targets)}</option>)}
              </select>
            </label>
            <label>
              {t('Filtrer par action')}
              <select value={effectFilter} onChange={(event) => setEffectFilter(event.target.value)}>
                <option value="">{t('Toutes les actions')}</option>
                {questionConditionProperties.map((effect) => <option key={effect} value={effect}>{t(effectLabels[effect])}</option>)}
              </select>
            </label>
          </div>
        )}
        {!existing.length ? (
          <p className="fq-editor-hint">{t('Aucune règle. Choisissez une cible et un effet pour en créer une.')}</p>
        ) : !filtered.length ? (
          <p className="fq-editor-hint" role="status">{t('Aucune règle ne correspond aux filtres.')}</p>
        ) : (
          <ul className="fq-rules-list">
            {filtered.map(({ target: item, effect, rule }) => (
              <li key={item.id + '-' + effect}>
                <button
                  className="fq-rule-selection"
                  type="button"
                  aria-pressed={target === item && property === effect}
                  onClick={() => {
                    onSelect({ targetId: item.id, property: effect });
                    editorHeading.current?.focus();
                  }}
                >
                  <strong>{t(questionConditionLabels[effect])}</strong>
                  <span>{item.parentPath && item.parentPath + ' › '}{item.title}</span>
                </button>
                {rule.references.length > 0 && (
                  <p className="fq-rule-references">{t('Références')} <code>{rule.references.map((name) => '{' + name + '}').join(', ')}</code></p>
                )}
                {rule.invalidSyntax && <p className="fq-field-error">{t('Expression SurveyJS invalide.')}</p>}
                {rule.missingReferences.map((name) => (
                  <p className="fq-field-error" key={name}>{t('Référence introuvable dans le formulaire « {0} ».', name)}</p>
                ))}
                {[...rule.sources, ...(rule.dependencies ?? [])].some((source) => (
                  getConditionQuestions(source, conditions).some((question) => question === item.definition)
                )) && (
                  <p className="fq-field-error">{t('Dépendance circulaire entre les règles.')}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="fq-editor-panel">
        <h2 ref={editorHeading} tabIndex={-1}>{t('Édition de la règle')}</h2>
        {selectable.length > 0 ? (
          <div className="fq-editor-fields">
            <div className="fq-rule-controls">
              <label>
                {t('Cible de la règle')}
                <select value={target?.id ?? ''} onChange={(event) => onSelect({ targetId: event.target.value, property })}>
                  <option value="">{t('Choisir une cible')}</option>
                  {selectable.map((item) => (
                    <option value={item.id} key={item.id}>
                      {targetLabel(item, selectable)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Effet')}
                <select value={property} disabled={!target}
                  onChange={(event) => target && onSelect({ targetId: target.id, property: event.target.value as QuestionConditionProperty })}>
                  {questionConditionProperties.filter((effect) => target?.editable || effect === property).map((effect) => (
                    <option key={effect} value={effect}>{t(effectLabels[effect])}</option>
                  ))}
                </select>
              </label>
            </div>
            {(target?.kind === 'page' || target?.definition.type === 'panel') && property === 'requiredIf' && (
              <p className="fq-editor-hint">{t('Si la règle est vraie, une réponse au moins est requise dans cette section.')}</p>
            )}
            {target && (condition && !condition.editable ? (
              <>
                <code className="fq-condition-expression">
                  {typeof condition.expression === 'string' ? condition.expression : JSON.stringify(condition.expression)}
                </code>
                {onOpenJson && <button className="fq-editor-button" type="button" onClick={onOpenJson}>{t('Modifier dans JSON')}</button>}
              </>
            ) : (
              <RuleForm
                key={[target.id, property, version, condition?.expression].join(':')}
                rule={condition}
                sources={getSources(target)}
                onChange={(expression) => {
                  onChange(target, property, expression);
                  editorHeading.current?.focus();
                }}
              />
            ))}
          </div>
        ) : <p className="fq-editor-hint">{t('Ajoutez une question ou un panneau dans le concepteur.')}</p>}
      </section>
    </div>
  );
}

function targetLabel(item: SurveyRuleTarget, targets: SurveyRuleTarget[]) {
  const duplicate = targets.some((other) => other !== item
    && other.kind === item.kind && other.title === item.title && other.parentPath === item.parentPath);
  return [targetLabels[item.kind], item.title, item.parentPath].filter(Boolean).join(' · ')
    + (duplicate && typeof item.definition.name === 'string' ? ` (${item.definition.name})` : '');
}

function RuleForm({ rule, sources, onChange }: {
  rule?: QuestionCondition;
  sources: ConditionSource[];
  onChange: (expression?: string) => void;
}) {
  const { t } = useEditorLocalization();
  const { group, setGroup, expression } = useRuleCriteria(rule?.editable, sources);
  const savedExpression = rule?.editable && createRuleExpression(rule.editable);

  return (
    <>
      <RuleCriteria group={group} sources={sources} onChange={setGroup} expression={expression} expanded />
      <div className="fq-editor-actions">
        <button
          className="fq-editor-button fq-editor-primary"
          type="button"
          disabled={!expression || expression === savedExpression}
          onClick={() => expression && onChange(expression)}
        >
          {t('Appliquer la règle')}
        </button>
        {rule && (
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={() => onChange()}>
            {t('Retirer la règle')}
          </button>
        )}
      </div>
    </>
  );
}
