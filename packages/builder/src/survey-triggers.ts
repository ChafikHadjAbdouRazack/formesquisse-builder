import { formatEditorMessage } from './editor-message.js';
import { Serializer, buildTriggerExpression } from 'survey-core';
import { canReferenceName, createRuleExpression, inspectConditionExpression, isVariableName } from './question-conditions.js';
import type { ConditionScope, QuestionCondition } from './question-conditions.js';
import { getQuestionTitle, isDisplayElement, isEditableQuestion, isSurveyObject } from './question-types.js';
import type { Question, SurveyElement, SurveyObject } from './question-types.js';
import type { PanelEntry } from './survey-document.js';
import type { SurveyRuleTarget } from './survey-expressions.js';
import { getContainerPath } from './survey-layout.js';
import type { ElementLocation } from './survey-layout.js';
import { getMemberComparisons } from './survey-rule-sources.js';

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

export interface TriggerAnswer {
  name: string;
  title: string;
  path?: string;
  owners: SurveyElement[];
  writable: boolean;
}

function getAnswerName({ name, valueName }: SurveyElement) {
  return typeof valueName === 'string' && valueName ? valueName : name;
}

export function getTriggerAnswers(questions: TriggerQuestion[], elements: ElementLocation[] = []): TriggerAnswer[] {
  const answers = new Map<string, TriggerAnswer>();

  function add(definition: SurveyElement, name: string, title: string, path?: string, containers: SurveyElement[] = []) {
    if (isDisplayElement(definition)) return;
    const owners = [...containers, definition];
    function addPath(name: string, title: string) {
      const key = name.toLowerCase();
      if (isVariableName(name) && !answers.has(key)) {
        answers.set(key, { name, title, path, owners, writable: definition.type !== 'expression' });
      }
    }
    addPath(name, title);
    if (isEditableQuestion(definition)) {
      for (const member of getMemberComparisons(definition, getAnswerName(definition) ?? '')) {
        addPath(name + member.suffix, `${title} › ${member.title}`);
      }
    }
  }

  for (const { definition, valueName, title, path } of questions) add(definition, valueName, title, path);
  for (const { entry: { definition }, parent } of elements) {
    if (!parent.templates.length || !Serializer.isDescendantOf(definition.type, 'question')) continue;
    const containers = parent.templates.map(({ definition }) => definition);
    const names = [...containers, definition].map(getAnswerName);
    if (!names.every((name): name is string => Boolean(name && canReferenceName(name) && !name.includes('.')))) continue;
    // Index zero is SurveyJS's first occurrence. Imported paths can use other indexes.
    add(definition, names.join('[0].'), getQuestionTitle(definition), getContainerPath(parent), containers);
  }
  return [...answers.values()];
}

export function findTriggerAnswer(name: string, answers: ReadonlyMap<string, TriggerAnswer>) {
  const normalized = name.toLowerCase();
  return answers.get(normalized) ?? answers.get(normalized.replace(/\[\d+\]/g, '[0]'));
}

type TriggerFieldName = 'gotoName' | 'setToName' | 'fromName';

export interface TriggerReference {
  property: TriggerFieldName;
  name: string;
  question?: TriggerQuestion;
  answer?: TriggerAnswer;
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

export function inspectSurveyTriggers(
  list: unknown, questions: TriggerQuestion[], conditionScope: ConditionScope, answers = getTriggerAnswers(questions), t = formatEditorMessage,
): SurveyTrigger[] {
  if (!Array.isArray(list)) return [];
  const byAnswer = new Map(answers.map((answer) => [answer.name.toLowerCase(), answer]));
  const byDefinition = new Map(questions.map((question) => [question.definition, question]));
  const knownReferences = new Set([...conditionScope.knownReferences, ...getTriggerVariableNames(list)]);
  const scope = { ...conditionScope, knownReferences };

  function inspectExpression(expression: unknown, editable = false) {
    const inspected = inspectConditionExpression(expression, scope, editable);
    const sources = new Set(inspected.sources);
    for (const name of inspected.references) {
      findTriggerAnswer(name, byAnswer)?.owners.forEach((owner) => sources.add(owner));
    }
    return {
      ...inspected,
      sources: [...sources],
      missingReferences: inspected.missingReferences.filter((name) => !findTriggerAnswer(name, byAnswer)),
    };
  }

  function inspectReference(definition: SurveyObject, property: TriggerFieldName, required: boolean, variable = false): TriggerReference | undefined {
    const value = definition[property];
    if (!required && (value === undefined || value === '')) return;
    const name = typeof value === 'string' ? value : '';
    const label = t(property === 'fromName' ? 'Source' : 'Destination');
    if (!name.trim()) return { property, name, advanced: variable, problem: `${label} à renseigner.` };
    if (variable) return { property, name, advanced: true };

    const normalized = name.toLowerCase();
    const resolved = property === 'gotoName' ? undefined : findTriggerAnswer(name, byAnswer);
    const answer = resolved && (property === 'fromName' || resolved.writable) ? resolved : undefined;
    const question = property === 'gotoName'
      ? questions.find((option) => option.name.toLowerCase() === normalized)
      : answer && byDefinition.get(answer.owners[0]!);
    const advanced = property === 'fromName' && knownReferences.has(normalized);
    const problem = question || answer || advanced ? undefined : t('{0} introuvable « {1} ».', label, name);
    return { property, name, question, answer, advanced, problem };
  }

  return list.map((definition: unknown, index) => {
    const type = getTriggerType(definition);
    if (!type || !isSurveyObject(definition)) {
      const name = isSurveyObject(definition) && typeof definition.type === 'string' ? definition.type : '';
      return { index, definition, editable: false, label: name ? t('Déclencheur « {0} »', name) : t('Déclencheur non reconnu') };
    }

    const legacyCondition = definition.expression === undefined && typeof definition.name === 'string';
    const expression = legacyCondition
      ? buildTriggerExpression(definition.name as string, typeof definition.operator === 'string' ? definition.operator : 'equal', definition.value)
      : definition.expression;
    const condition = expression === undefined || expression === '' ? undefined : inspectExpression(expression, true);
    const result = type === 'runexpression' ? inspectExpression(definition.runExpression) : undefined;
    const destination = type === 'skip' ? inspectReference(definition, 'gotoName', true)
      : type === 'complete' ? undefined
        : inspectReference(definition, 'setToName', type !== 'runexpression', type === 'setvalue' && definition.isVariable === true);
    const source = type === 'copyvalue' ? inspectReference(definition, 'fromName', true) : undefined;
    const label = [t(triggerActions[type]), destination?.answer?.title ?? destination?.question?.title ?? destination?.name].filter(Boolean).join(' · ');
    return {
      index, definition, type, condition, result, destination, source, label, legacyCondition,
      editable: (expression === undefined || typeof expression === 'string')
        && (type !== 'runexpression' || definition.runExpression === undefined || typeof definition.runExpression === 'string')
        && !(type === 'setvalue' && definition.isVariable === true),
    };
  });
}

export function getAffectedTriggers(triggers: SurveyTrigger[], sources: SurveyElement[]) {
  return triggers.filter(({ condition, result, destination, source }) => (
    sources.some((question) => condition?.sources.includes(question) || result?.sources.includes(question)
      || destination?.question?.definition === question || source?.question?.definition === question
      || destination?.answer?.owners.includes(question) || source?.answer?.owners.includes(question))
  ));
}

export function hasUneditableTriggerReference(trigger: SurveyTrigger, source: SurveyElement) {
  // A distinct answer name stays in place when the question's technical name changes.
  if (typeof source.valueName === 'string' && source.valueName) return false;
  const { condition, result, legacyCondition, destination, source: copySource } = trigger;
  return Boolean(result?.sources.includes(source) || (condition?.sources.includes(source) && !legacyCondition && !condition.editable)
    || [destination, copySource].some((field) => field?.answer?.owners.includes(source) && field.answer.owners[0] !== source));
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
