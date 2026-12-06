import { useRef, useState } from 'react';
import { ConditionFields, conditionFromDraft, draftFromCondition, emptyCondition } from './condition-settings.js';
import type { ConditionDraft, ConditionSource } from './condition-settings.js';
import { createRuleExpression, getConditionQuestions, questionConditionLabels, questionConditionProperties } from './question-conditions.js';
import type { ComposedCondition, ConditionGroup, QuestionCondition, QuestionConditionProperty, QuestionConditions } from './question-conditions.js';
import type { SurveyRuleTarget } from './survey-expressions.js';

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

export function SurveyRulesEditor({ targets, conditions, selection, version, getSources, onSelect, onChange, onOpenJson }: {
  targets: SurveyRuleTarget[];
  conditions: QuestionConditions;
  selection?: RuleSelection;
  version: number;
  getSources: (target: SurveyRuleTarget) => ConditionSource[];
  onSelect: (selection: RuleSelection) => void;
  onChange: (target: SurveyRuleTarget, property: QuestionConditionProperty, expression?: string) => void;
  onOpenJson: () => void;
}) {
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const target = targets.find(({ id }) => id === selection?.targetId);
  const property = selection?.property ?? 'visibleIf';
  const condition = target && conditions.get(target.definition)?.[property];
  const selectable = targets.filter((item) => item.editable || item === target);
  const existing = targets.flatMap((item) => questionConditionProperties.flatMap((effect) => {
    const rule = conditions.get(item.definition)?.[effect];
    return rule ? [{ target: item, effect, rule }] : [];
  }));

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel">
        <h2>Règles du formulaire</h2>
        {!existing.length ? (
          <p className="fq-editor-hint">Aucune règle. Choisissez une cible et un effet pour en créer une.</p>
        ) : (
          <ul className="fq-rules-list">
            {existing.map(({ target: item, effect, rule }) => (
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
                  <strong>{questionConditionLabels[effect]}</strong>
                  <span>{item.parentPath && item.parentPath + ' › '}{item.title}</span>
                </button>
                {rule.references.length > 0 && (
                  <p className="fq-rule-references">Références <code>{rule.references.map((name) => '{' + name + '}').join(', ')}</code></p>
                )}
                {rule.invalidSyntax && <p className="fq-field-error">Expression SurveyJS invalide.</p>}
                {rule.missingReferences.map((name) => (
                  <p className="fq-field-error" key={name}>Référence introuvable dans le formulaire « {name} ».</p>
                ))}
                {rule.sources.some((source) => getConditionQuestions(source, conditions).some((question) => question === item.definition)) && (
                  <p className="fq-field-error">Dépendance circulaire entre les règles.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="fq-editor-panel">
        <h2 ref={editorHeading} tabIndex={-1}>Édition de la règle</h2>
        {selectable.length > 0 ? (
          <div className="fq-editor-fields">
            <div className="fq-rule-controls">
              <label>
                Cible de la règle
                <select value={target?.id ?? ''} onChange={(event) => onSelect({ targetId: event.target.value, property })}>
                  <option value="">Choisir une cible</option>
                  {selectable.map((item) => (
                    <option value={item.id} key={item.id}>
                      {targetLabels[item.kind]} · {item.title}{item.parentPath && ' · ' + item.parentPath}
                      {selectable.some((other) => other !== item
                        && other.kind === item.kind && other.title === item.title && other.parentPath === item.parentPath)
                        && typeof item.definition.name === 'string' && ' (' + item.definition.name + ')'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Effet
                <select value={property} disabled={!target}
                  onChange={(event) => target && onSelect({ targetId: target.id, property: event.target.value as QuestionConditionProperty })}>
                  {questionConditionProperties.filter((effect) => target?.editable || effect === property).map((effect) => (
                    <option key={effect} value={effect}>{effectLabels[effect]}</option>
                  ))}
                </select>
              </label>
            </div>
            {(target?.kind === 'page' || target?.definition.type === 'panel') && property === 'requiredIf' && (
              <p className="fq-editor-hint">Si la règle est vraie, une réponse au moins est requise dans cette section.</p>
            )}
            {target && (condition && !condition.editable ? (
              <>
                <code className="fq-condition-expression">
                  {typeof condition.expression === 'string' ? condition.expression : JSON.stringify(condition.expression)}
                </code>
                <button className="fq-editor-button" type="button" onClick={onOpenJson}>Modifier dans JSON</button>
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
        ) : <p className="fq-editor-hint">Ajoutez une question ou un panneau dans le concepteur.</p>}
      </section>
    </div>
  );
}

interface GroupDraft {
  id: number;
  operator: ConditionGroup['operator'];
  children: RuleDraft[];
}

type RuleDraft = GroupDraft | (ConditionDraft & { id: number });

function toDraft(rule: ComposedCondition, sources: ConditionSource[], id = 0): RuleDraft {
  return 'children' in rule
    ? { id, operator: rule.operator, children: rule.children.map((child, index) => toDraft(child, sources, index)) }
    : { id, ...draftFromCondition(rule, sources) };
}

function toCondition(draft: RuleDraft, sources: ConditionSource[]): ComposedCondition | undefined {
  if (!('children' in draft)) return conditionFromDraft(draft, sources);

  const children: ComposedCondition[] = [];
  for (const child of draft.children) {
    const condition = toCondition(child, sources);
    if (!condition) return;
    children.push(condition);
  }
  return children.length === 1 ? children[0] : { operator: draft.operator, children };
}

function RuleForm({ rule, sources, onChange }: {
  rule?: QuestionCondition;
  sources: ConditionSource[];
  onChange: (expression?: string) => void;
}) {
  const [group, setGroup] = useState<GroupDraft>(() => {
    const saved = rule?.editable && toDraft(rule.editable, sources);
    if (saved && 'children' in saved) return saved;
    return { id: 0, operator: 'and', children: [saved ?? { id: 0, ...emptyCondition }] };
  });
  const condition = toCondition(group, sources);
  const expression = condition && createRuleExpression(condition);
  const savedExpression = rule?.editable && createRuleExpression(rule.editable);

  return (
    <>
      {sources.length > 0 ? (
        <RuleGroup group={group} root sources={sources} onChange={setGroup} />
      ) : (
        <p className="fq-editor-hint">Ajoutez une question source compatible pour créer une condition.</p>
      )}
      {expression && <code className="fq-rule-expression">{expression}</code>}
      <div className="fq-editor-actions">
        <button
          className="fq-editor-button fq-editor-primary"
          type="button"
          disabled={!expression || expression === savedExpression}
          onClick={() => expression && onChange(expression)}
        >
          Appliquer la règle
        </button>
        {rule && (
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={() => onChange()}>
            Retirer la règle
          </button>
        )}
      </div>
    </>
  );
}

function RuleGroup({ group, root, sources, onChange, onRemove }: {
  group: GroupDraft;
  root?: boolean;
  sources: ConditionSource[];
  onChange: (group: GroupDraft) => void;
  onRemove?: () => void;
}) {
  function add(asGroup: boolean) {
    const id = Math.max(-1, ...group.children.map((child) => child.id)) + 1;
    const child: RuleDraft = asGroup
      ? { id, operator: group.operator === 'and' ? 'or' : 'and', children: [{ id: 0, ...emptyCondition }, { id: 1, ...emptyCondition }] }
      : { id, ...emptyCondition };
    onChange({ ...group, children: [...group.children, child] });
  }

  function remove(id: number) {
    onChange({ ...group, children: group.children.filter((child) => child.id !== id) });
  }

  function update(next: RuleDraft) {
    onChange({ ...group, children: group.children.map((child) => child.id === next.id ? next : child) });
  }

  return (
    <fieldset className="fq-rule-group fq-editor-fields">
      <legend>{root ? 'Critères de la règle' : 'Groupe'}</legend>
      <label>
        Correspondance
        <select value={group.operator} onChange={(event) => onChange({
          ...group, operator: event.target.value === 'or' ? 'or' : 'and',
        })}>
          <option value="and">ET · Tous les critères</option>
          <option value="or">OU · Au moins un critère</option>
        </select>
      </label>
      {group.children.map((child, index) => 'children' in child ? (
        <RuleGroup key={child.id} group={child} sources={sources} onChange={update}
          onRemove={group.children.length > 1 ? () => remove(child.id) : undefined} />
      ) : (
        <fieldset className="fq-rule-criterion" key={child.id}>
          <legend>Critère {index + 1}</legend>
          <div className="fq-rule-comparison">
            <ConditionFields draft={child} sources={sources} onChange={(next) => update({ id: child.id, ...next })} />
          </div>
          {group.children.length > 1 && (
            <button className="fq-editor-button fq-editor-danger" type="button" onClick={() => remove(child.id)}>
              Retirer le critère
            </button>
          )}
        </fieldset>
      ))}
      <div className="fq-editor-actions">
        <button className="fq-editor-button" type="button" onClick={() => add(false)}>Ajouter un critère</button>
        <button className="fq-editor-button" type="button" onClick={() => add(true)}>Ajouter un groupe</button>
        {onRemove && (
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={onRemove}>Retirer le groupe</button>
        )}
      </div>
    </fieldset>
  );
}
