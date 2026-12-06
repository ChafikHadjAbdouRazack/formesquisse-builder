import { Serializer, buildTriggerExpression } from 'survey-core';
import { createRuleExpression, getReferencedQuestion, inspectConditionExpression } from './question-conditions.js';
import type { ConditionScope, QuestionCondition } from './question-conditions.js';
import { isSurveyObject } from './question-types.js';
import type { Question, SurveyElement, SurveyObject } from './question-types.js';
import type { PanelEntry } from './survey-document.js';
import type { SurveyRuleTarget } from './survey-expressions.js';

export const triggerActions = {
  skip: 'Sauter vers une question',
  complete: 'Terminer le formulaire',
  setvalue: 'Attribuer une valeur',
  copyvalue: 'Copier une réponse',
  runexpression: 'Exécuter une expression',
} as const;

export type TriggerType = keyof typeof triggerActions;

export function getTriggerType(definition: unknown): TriggerType | undefined {
  if (!isSurveyObject(definition) || typeof definition.type !== 'string') return;
  const type = definition.type.toLowerCase().replace(/trigger$/, '');
  if (Object.hasOwn(triggerActions, type)) return type as TriggerType;
}

export function getTriggerVariableNames(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return (list as unknown[]).flatMap((item) => (
    isSurveyObject(item) && getTriggerType(item) === 'setvalue' && item.isVariable === true && typeof item.setToName === 'string'
      ? [item.setToName.toLowerCase()] : []
  ));
}

interface TriggerQuestion {
  definition: SurveyElement;
  name: string;
  valueName: string;
  title: string;
  path?: string;
}

export function getTriggerQuestions(targets: SurveyRuleTarget[], inTemplate?: PanelEntry): TriggerQuestion[] {
  return targets.flatMap(({ definition, template, title, parentPath }) => {
    const { name, valueName, type } = definition;
    if (template !== inTemplate || typeof name !== 'string' || typeof type !== 'string' || !Serializer.isDescendantOf(type, 'question')) return [];
    return [{ definition: definition as SurveyElement, name, valueName: typeof valueName === 'string' && valueName ? valueName : name, title, path: parentPath }];
  });
}

type TriggerFieldName = 'gotoName' | 'setToName' | 'fromName';

export interface TriggerReference {
  property: TriggerFieldName;
  name: string;
  question?: TriggerQuestion;
  problem?: string;
  advanced: boolean;
}

export interface SurveyTrigger {
  index: number;
  definition: unknown;
  type?: TriggerType;
  condition?: QuestionCondition;
  result?: QuestionCondition;
  destination?: TriggerReference;
  source?: TriggerReference;
  legacyCondition?: boolean;
  editable: boolean;
  label: string;
}

export function inspectSurveyTriggers(list: unknown, questions: TriggerQuestion[], conditionScope: ConditionScope): SurveyTrigger[] {
  if (!Array.isArray(list)) return [];
  const byAnswer = new Map(questions.map((question) => [question.valueName.toLowerCase(), question.definition]));
  const byDefinition = new Map(questions.map((question) => [question.definition, question]));
  const knownReferences = new Set([...conditionScope.knownReferences, ...getTriggerVariableNames(list)]);
  const scope = { ...conditionScope, knownReferences };

  function inspectReference(definition: SurveyObject, property: TriggerFieldName, required: boolean, variable = false): TriggerReference | undefined {
    const value = definition[property];
    if (!required && (value === undefined || value === '')) return;
    const name = typeof value === 'string' ? value : '';
    const label = property === 'fromName' ? 'Source' : 'Destination';
    if (!name.trim()) return { property, name, advanced: variable, problem: `${label} à renseigner.` };
    if (variable) return { property, name, advanced: true };

    const normalized = name.toLowerCase();
    const answer = getReferencedQuestion(normalized, byAnswer);
    const question = property === 'gotoName'
      ? questions.find((option) => option.name.toLowerCase() === normalized)
      : answer && byDefinition.get(answer);
    const advanced = property !== 'gotoName' && (question ? question.valueName.toLowerCase() !== normalized
      : property === 'fromName' && knownReferences.has(normalized));
    const problem = question || advanced ? undefined : `${label} introuvable « ${name} ».`;
    return { property, name, question, advanced, problem };
  }

  return list.map((definition: unknown, index) => {
    const type = getTriggerType(definition);
    if (!type || !isSurveyObject(definition)) {
      const name = isSurveyObject(definition) && typeof definition.type === 'string' ? definition.type : '';
      return { index, definition, editable: false, label: name ? `Déclencheur « ${name} »` : 'Déclencheur non reconnu' };
    }

    const legacyCondition = definition.expression === undefined && typeof definition.name === 'string';
    const expression = legacyCondition
      ? buildTriggerExpression(definition.name as string, typeof definition.operator === 'string' ? definition.operator : 'equal', definition.value)
      : definition.expression;
    const condition = expression === undefined || expression === '' ? undefined : inspectConditionExpression(expression, scope, true);
    const result = type === 'runexpression' ? inspectConditionExpression(definition.runExpression, scope) : undefined;
    const destination = type === 'skip' ? inspectReference(definition, 'gotoName', true)
      : type === 'complete' ? undefined
        : inspectReference(definition, 'setToName', type !== 'runexpression', type === 'setvalue' && definition.isVariable === true);
    const source = type === 'copyvalue' ? inspectReference(definition, 'fromName', true) : undefined;
    const label = [triggerActions[type], destination?.question?.title ?? destination?.name].filter(Boolean).join(' · ');
    return {
      index, definition, type, condition, result, destination, source, label, legacyCondition,
      editable: Boolean(condition?.editable && !legacyCondition && !destination?.advanced && !source?.advanced),
    };
  });
}

export function getAffectedTriggers(triggers: SurveyTrigger[], sources: SurveyElement[]) {
  return triggers.filter(({ condition, result, destination, source }) => (
    sources.some((question) => condition?.sources.includes(question) || result?.sources.includes(question)
      || destination?.question?.definition === question || source?.question?.definition === question)
  ));
}

export function hasUneditableTriggerReference({ condition, result, legacyCondition }: SurveyTrigger, source: SurveyElement) {
  // A distinct answer name stays in place when the question's technical name changes.
  if (typeof source.valueName === 'string' && source.valueName) return false;
  return Boolean(result?.sources.includes(source) || (condition?.sources.includes(source) && !legacyCondition && !condition.editable));
}

export function renameTriggerQuestions(triggers: SurveyTrigger[], affected: SurveyTrigger[], from: Question, to: Question) {
  const changed = new Set(affected);
  const renameAnswer = !(typeof from.valueName === 'string' && from.valueName);
  const next: unknown[] = [];
  for (const trigger of triggers) {
    if (!changed.has(trigger) || !isSurveyObject(trigger.definition)) {
      next.push(trigger.definition);
      continue;
    }
    const { condition, destination, source, legacyCondition } = trigger;
    const definition = { ...trigger.definition };
    for (const field of [destination, source]) {
      if (field?.question?.definition !== from || (field.property !== 'gotoName' && !renameAnswer)) continue;
      // Retain a member path on imported copy or value assignments.
      definition[field.property] = to.name + field.name.slice(from.name.length);
    }
    if (renameAnswer && condition?.sources.includes(from)) {
      if (legacyCondition && typeof definition.name === 'string') {
        definition.name = to.name + definition.name.slice(from.name.length);
      } else if (condition.editable) {
        const expression = createRuleExpression(condition.editable, { from, to });
        if (!expression) return;
        definition.expression = expression;
      }
    }
    next.push(definition);
  }
  return next;
}
