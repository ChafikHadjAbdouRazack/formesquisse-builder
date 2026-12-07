import { ExpressionRunner, settings } from 'survey-core';
import { canReferenceName, getComparisonName, getConditionOperators, getExpressionReferences, getReferencedQuestion } from './question-conditions.js';
import type { ConditionReference } from './question-conditions.js';
import {
  getChoiceText, getChoiceValue, getQuestionTitle, getSurveyText, isChoiceQuestion, isEditableChoiceList, isEditableQuestion, isSurveyObject,
} from './question-types.js';
import type { Question, SurveyElement } from './question-types.js';
import { getContainerPath } from './survey-layout.js';
import type { ElementLocation } from './survey-layout.js';
import type { PanelEntry } from './survey-document.js';

export interface SurveyRuleSource extends ConditionReference {
  title: string;
  context: string;
}

const occurrenceContexts = {
  'panel.': 'Occurrence en cours',
  'parentPanel.': 'Occurrence parente',
  'prevPanel.': 'Occurrence précédente',
  'nextPanel.': 'Occurrence suivante',
};
type OccurrencePrefix = keyof typeof occurrenceContexts;

function textComparison(name: string, inputType: unknown): Question {
  return {
    type: 'text', name,
    inputType: inputType === 'number' || inputType === 'range' || inputType === 'date' ? inputType : 'text',
  };
}

export function getMemberComparisons(owner: Question, name: string) {
  if (owner.type === 'multipletext') {
    return (owner.items ?? []).flatMap((item) => canReferenceName(item.name) && !item.name.includes('.') ? [{
      question: textComparison(name, item.inputType),
      suffix: '.' + item.name,
      title: getSurveyText(item.title) || item.name,
    }] : []);
  }
  if (owner.type === 'matrix') {
    return (owner.rows ?? []).flatMap((row) => {
      const value = getChoiceValue(row);
      const question = choiceComparison(name, 'radiogroup', owner.columns);
      return question && typeof value === 'string' && canReferenceName(value) && !value.includes('.')
        ? [{ question, suffix: '.' + value, title: getChoiceText(row) }]
        : [];
    });
  }
  if (owner.type !== 'matrixdropdown' && owner.type !== 'matrixdynamic') return [];
  const rows = owner.type === 'matrixdropdown' ? owner.rows ?? [] : Array.from(
    { length: Math.min(settings.matrix.maxRowCountInCondition, Math.max(1, owner.minRowCount ?? 0, owner.rowCount ?? 2)) },
    (_, index) => ({ value: `[${index}]`, text: `Ligne ${index + 1}` }),
  );
  return rows.flatMap((row) => {
    const value = getChoiceValue(row);
    if (typeof value !== 'string'
      || (owner.type === 'matrixdropdown' && (!canReferenceName(value) || value.includes('.')))) return [];
    const rowPath = owner.type === 'matrixdynamic' ? value : '.' + value;
    return (owner.columns ?? []).flatMap((column) => {
      if (!canReferenceName(column.name) || column.name.includes('.')) return [];
      const type = column.cellType === 'default' ? owner.cellType : column.cellType ?? owner.cellType;
      const question = type === 'text' ? textComparison(name, column.inputType)
        : type === 'comment' ? { type: 'comment' as const, name }
        : !column.choicesByUrl && !column.choicesFromQuestion && !owner.choicesByUrl
          ? choiceComparison(name, type ?? 'dropdown', column.choices ?? owner.choices)
          : undefined;
      return question ? [{
        question, suffix: `${rowPath}.${column.name}`, title: `${getChoiceText(row)} › ${getSurveyText(column.title) || column.name}`,
      }] : [];
    });
  });
}

function getNativeComparison(owner: Question, name: string): ConditionReference | undefined {
  if (owner.type === 'expression' && typeof owner.expression === 'string'
    && owner.expression.trim() && new ExpressionRunner(owner.expression).canRun()) {
    return { question: textComparison(name, 'text'), dynamicValue: true };
  }
  if (owner.type === 'boolean') {
    const choices = [
      { value: owner.valueTrue ?? true, text: getSurveyText(owner.labelTrue) || 'Oui' },
      { value: owner.valueFalse ?? false, text: getSurveyText(owner.labelFalse) || 'Non' },
    ];
    const question = choiceComparison(name, 'radiogroup', choices);
    if (question) return { question };
  }
  if (owner.type === 'slider' && (owner.sliderType === undefined || owner.sliderType === 'single')) {
    return { question: textComparison(name, 'number') };
  }
  if (owner.type === 'tagbox' && !owner.choicesByUrl && !owner.choicesFromQuestion) {
    const question = choiceComparison(name, 'checkbox', owner.choices);
    if (question) return { question };
  }
}

function choiceComparison(name: string, type: string, choices: unknown): Question | undefined {
  if ((type === 'dropdown' || type === 'radiogroup' || type === 'checkbox')
    && isEditableChoiceList(choices) && choices?.length) return { name, type, choices };
}

export function getAdditionalRuleSources(
  scopes: ReadonlyMap<PanelEntry | undefined, ElementLocation[]>, templates: PanelEntry[], calculations: unknown,
  global: ReadonlyMap<string, SurveyElement>,
) {
  const sources = new Map<string, SurveyRuleSource>();
  const ambiguous = new Set<string>();

  function add(source: SurveyRuleSource) {
    const key = getComparisonName(source).toLowerCase();
    if (sources.has(key)) ambiguous.add(key);
    sources.set(key, source);
  }

  function addQuestions(elements: ElementLocation[], prefix?: OccurrencePrefix) {
    for (const { entry: { definition }, parent } of elements) {
      if (!isEditableQuestion(definition)) continue;
      const owner: SurveyElement = definition;
      const name = typeof owner.valueName === 'string' && owner.valueName ? owner.valueName : definition.name;
      if (!canReferenceName(name)) continue;
      const title = getQuestionTitle(owner);
      const context = prefix ? occurrenceContexts[prefix] : getContainerPath(parent);
      const native = getNativeComparison(definition, name);
      if (native) {
        add({ ...native, owner, prefix, title, context });
      } else if (prefix && prefix !== 'panel.' && getConditionOperators(definition).length
        && (!isChoiceQuestion(definition) || definition.choices?.length && !definition.choicesFromQuestion && !definition.choicesByUrl)) {
        add({ question: { ...definition, name, valueName: undefined }, owner, prefix, title, context });
      }
      for (const member of getMemberComparisons(definition, name)) {
        add({ ...member, owner, prefix, title: `${title} › ${member.title}`, context });
      }
    }
  }

  addQuestions(scopes.get(undefined) ?? []);
  const template = templates.at(-1);
  if (template) {
    const local = scopes.get(template) ?? [];
    addQuestions(local, 'panel.');
    addQuestions(local, 'prevPanel.');
    addQuestions(local, 'nextPanel.');
    const parent = templates.at(-2);
    if (parent) addQuestions(scopes.get(parent) ?? [], 'parentPanel.');
    add({ question: textComparison('panelIndex', 'number'), title: 'Numéro de l’occurrence', context: occurrenceContexts['panel.'] });
  }
  if (Array.isArray(calculations)) {
    const expressions = new Map<string, string>();
    for (const item of calculations as unknown[]) {
      if (isSurveyObject(item) && typeof item.name === 'string' && typeof item.expression === 'string') {
        expressions.set(item.name.toLowerCase(), item.expression);
      }
    }

    function getDependencies(name: string) {
      const visited = new Set<string>();
      const dependencies = new Set<SurveyElement>();
      const pending = [name.toLowerCase()];
      for (const current of pending) {
        if (visited.has(current)) continue;
        visited.add(current);
        const expression = expressions.get(current);
        if (expression === undefined) continue;
        for (const reference of getExpressionReferences(expression)) {
          const owner = getReferencedQuestion(reference, global);
          if (owner) dependencies.add(owner);
          else if (expressions.has(reference)) pending.push(reference);
        }
      }
      return dependencies;
    }

    for (const item of calculations as unknown[]) {
      if (!isSurveyObject(item) || typeof item.name !== 'string' || !canReferenceName(item.name)
        || typeof item.expression !== 'string' || !item.expression.trim() || !new ExpressionRunner(item.expression).canRun()
        || item.calculateOnComplete === true) continue;
      add({
        question: textComparison(item.name, 'text'), title: item.name, context: 'Valeur calculée',
        dynamicValue: true, dependencies: getDependencies(item.name),
      });
    }
  }
  for (const key of ambiguous) sources.delete(key);
  return sources;
}
