import { useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { ConditionFields, conditionFromDraft, draftFromCondition, emptyCondition } from './condition-settings.js';
import type { ConditionDraft, ConditionSource } from './condition-settings.js';
import { createRuleExpression } from './question-conditions.js';
import type { ComposedCondition, ConditionGroup } from './question-conditions.js';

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

export function useRuleCriteria(rule: ComposedCondition | undefined, sources: ConditionSource[]) {
  const [group, setGroup] = useState<GroupDraft>(() => {
    const saved = rule && toDraft(rule, sources);
    if (saved && 'children' in saved) return saved;
    return { id: 0, operator: 'and', children: [saved ?? { id: 0, ...emptyCondition }] };
  });
  const condition = toCondition(group, sources);
  return { group, setGroup, expression: condition && createRuleExpression(condition) };
}

export function RuleCriteria({ group, sources, onChange, expression, expanded }: {
  group: GroupDraft;
  sources: ConditionSource[];
  onChange: (group: GroupDraft) => void;
  expression?: string;
  expanded?: boolean;
}) {
  const { t } = useEditorLocalization();
  return (
    <>
      {sources.length > 0 ? (
        <RuleGroup group={group} root sources={sources} onChange={onChange} expanded={expanded} />
      ) : (
        <p className="fq-editor-hint">{t('Ajoutez une question source compatible pour créer une condition.')}</p>
      )}
      {expression && <code className="fq-rule-expression">{expression}</code>}
    </>
  );
}

function RuleGroup({ group, root, sources, onChange, onRemove, expanded }: {
  group: GroupDraft;
  root?: boolean;
  sources: ConditionSource[];
  onChange: (group: GroupDraft) => void;
  onRemove?: () => void;
  expanded?: boolean;
}) {
  const { t } = useEditorLocalization();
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
      <legend>{root ? t('Critères de la règle') : t('Groupe')}</legend>
      <label>
        {t('Correspondance')}
        <select value={group.operator} onChange={(event) => onChange({
          ...group, operator: event.target.value === 'or' ? 'or' : 'and',
        })}>
          <option value="and">{t('ET · Tous les critères')}</option>
          <option value="or">{t('OU · Au moins un critère')}</option>
        </select>
      </label>
      {group.children.map((child, index) => 'children' in child ? (
        <RuleGroup key={child.id} group={child} sources={sources} onChange={update}
          expanded={expanded}
          onRemove={group.children.length > 1 ? () => remove(child.id) : undefined} />
      ) : (
        <fieldset className="fq-rule-criterion" key={child.id}>
          <legend>{t('Critère')} {index + 1}</legend>
          <div className="fq-rule-comparison" data-expanded={expanded || undefined}>
            <ConditionFields draft={child} sources={sources} expanded={expanded} onChange={(next) => update({ id: child.id, ...next })} />
          </div>
          {group.children.length > 1 && (
            <button className="fq-editor-button fq-editor-danger" type="button" onClick={() => remove(child.id)}>
              {t('Retirer le critère')}
            </button>
          )}
        </fieldset>
      ))}
      <div className="fq-editor-actions">
        <button className="fq-editor-button" type="button" onClick={() => add(false)}>{t('Ajouter un critère')}</button>
        <button className="fq-editor-button" type="button" onClick={() => add(true)}>{t('Ajouter un groupe')}</button>
        {onRemove && (
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={onRemove}>{t('Retirer le groupe')}</button>
        )}
      </div>
    </fieldset>
  );
}
