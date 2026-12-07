import { BinaryOperand, ConditionsParser, Const, Variable } from 'survey-core';
import type { Operand } from 'survey-core';
import { getChoiceValue, isChoiceQuestion, isEditableQuestion, isNumericInput, isRangeQuestion } from './question-types.js';
import type { Question, SurveyElement, SurveyObject } from './question-types.js';

export const conditionOperators = {
  equal: { label: 'est égal à', symbol: '=' },
  notequal: { label: 'est différent de', symbol: '!=' },
  contains: { label: 'contient', symbol: 'contains' },
  notcontains: { label: 'ne contient pas', symbol: 'notcontains' },
  greater: { label: 'est supérieur à', symbol: '>' },
  greaterorequal: { label: 'est supérieur ou égal à', symbol: '>=' },
  less: { label: 'est inférieur à', symbol: '<' },
  lessorequal: { label: 'est inférieur ou égal à', symbol: '<=' },
} as const;

export type ConditionOperator = keyof typeof conditionOperators;

export const questionConditionLabels = {
  visibleIf: 'Condition d’affichage',
  requiredIf: 'Condition d’obligation',
  enableIf: 'Condition de modification',
} as const;

export type QuestionConditionProperty = keyof typeof questionConditionLabels;
export const questionConditionProperties = Object.keys(questionConditionLabels) as QuestionConditionProperty[];

export interface EditableCondition {
  source: Question;
  operator: ConditionOperator;
  value: string;
  localToPanel?: boolean;
}

export interface ConditionGroup {
  operator: 'and' | 'or';
  children: ComposedCondition[];
}

export type ComposedCondition = EditableCondition | ConditionGroup;

export interface QuestionCondition {
  expression: unknown;
  references: string[];
  sources: SurveyElement[];
  missingReferences: string[];
  invalidSyntax: boolean;
  editable?: ComposedCondition;
}

export type ConditionsByProperty = Partial<Record<QuestionConditionProperty, QuestionCondition>>;
export type QuestionConditions = ReadonlyMap<SurveyObject, ConditionsByProperty>;

export interface ConditionScope {
  byName: ReadonlyMap<string, SurveyElement>;
  knownReferences: ReadonlySet<string>;
}

export function getConditionOperators(question: Question): readonly ConditionOperator[] {
  if (question.type === 'checkbox') return ['contains', 'notcontains'];
  if (isRangeQuestion(question)) {
    return ['equal', 'notequal', 'greater', 'greaterorequal', 'less', 'lessorequal'];
  }
  if (question.type === 'text' || question.type === 'comment') {
    return ['equal', 'notequal', 'contains', 'notcontains'];
  }
  if (question.type === 'radiogroup' || question.type === 'dropdown') return ['equal', 'notequal'];
  return [];
}

function questionReference(name: string) {
  return `{${name}}`;
}

export function canReferenceName(name: string) {
  if (!name || name.startsWith('$') || /[\\[\]]/.test(name)) return false;

  const reference = questionReference(name);
  const operand = new ConditionsParser().parseExpression(reference);
  return operand instanceof Variable && operand.variable === name && operand.toString() === reference;
}

export function createConditionExpression({ source, operator, value, localToPanel }: EditableCondition) {
  if (!canReferenceName(source.name) || !getConditionOperators(source).includes(operator) || !value.trim()) return;
  const choice = isChoiceQuestion(source) ? source.choices?.find((item) => String(getChoiceValue(item)) === value) : undefined;
  if (isChoiceQuestion(source) && choice === undefined) return;

  const inputType = source.type === 'text' ? source.inputType : undefined;
  if (inputType === 'date') {
    const day = new Date(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(day.getTime()) || !day.toISOString().startsWith(value)) {
      return;
    }
  }

  const expected = choice !== undefined ? getChoiceValue(choice) : isNumericInput(inputType) ? Number(value) : value;
  if (typeof expected === 'number' && !Number.isFinite(expected)) return;

  const literal = typeof expected === 'string' ? `'${expected.replace(/['"]/g, '\\$&')}'` : String(expected);
  const name = localToPanel ? `panel.${source.name}` : source.name;
  const expression = `${questionReference(name)} ${conditionOperators[operator].symbol} ${literal}`;
  const parsed = new ConditionsParser().parseExpression(expression);
  // SurveyJS normalizes some operator spellings even inside string literals.
  if (parsed instanceof BinaryOperand && parsed.rightOperand instanceof Const && parsed.rightOperand.evaluate() === expected) {
    return expression;
  }
}

export function createRuleExpression(rule: ComposedCondition, rename?: { from: SurveyElement; to: Question; choice?: { from: string; to: string } }): string | undefined {
  if (!('children' in rule)) {
    if (rename?.from !== rule.source) return createConditionExpression(rule);
    const value = rename.choice?.from === rule.value ? rename.choice.to : rule.value;
    return createConditionExpression({ ...rule, source: rename.to, value });
  }

  const expressions: string[] = [];
  for (const child of rule.children) {
    const expression = createRuleExpression(child, rename);
    if (!expression) return;
    expressions.push('children' in child ? '(' + expression + ')' : expression);
  }
  return expressions.length ? expressions.join(' ' + rule.operator + ' ') : undefined;
}

function readEditableCondition(operand: Operand, byName: ReadonlyMap<string, SurveyElement>): ComposedCondition | undefined {
  if (!(operand instanceof BinaryOperand)) return;

  if (operand.operator === 'and' || operand.operator === 'or') {
    const children: ComposedCondition[] = [];
    for (const part of [operand.leftOperand, operand.rightOperand] as Operand[]) {
      const child = readEditableCondition(part, byName);
      if (!child) return;
      if ('children' in child && child.operator === operand.operator) children.push(...child.children);
      else children.push(child);
    }
    return { operator: operand.operator, children };
  }

  const left: unknown = operand.leftOperand;
  const right: unknown = operand.rightOperand;
  if (!(left instanceof Variable) || !(right instanceof Const) || right instanceof Variable) return;
  if (left.toString() !== questionReference(left.variable) || !Object.hasOwn(conditionOperators, operand.operator)) return;

  const reference = left.variable.toLowerCase();
  const source = byName.get(reference);
  const value: unknown = right.evaluate();
  if (!source || !isEditableQuestion(source) || source.valueName && source.valueName !== source.name) return;
  const sourceName = source.name.toLowerCase();
  const localToPanel = reference === 'panel.' + sourceName;
  if (!localToPanel && reference !== sourceName) return;
  if (isChoiceQuestion(source)) {
    if (!source.choices?.some((choice) => getChoiceValue(choice) === value)) return;
  } else {
    const isNumeric = source.type === 'text' && isNumericInput(source.inputType);
    if (typeof value !== (isNumeric ? 'number' : 'string')) return;
  }

  const condition: EditableCondition = { source, operator: operand.operator as ConditionOperator, value: String(value) };
  if (localToPanel) condition.localToPanel = true;
  if (createConditionExpression(condition)) return condition;
}

export function getExpressionReferences(expression: string, operand: Operand | null = new ConditionsParser().parseExpression(expression)) {
  const references: string[] = [];
  if (operand) operand.setVariables(references);
  else for (const [, reference] of expression.matchAll(/\{([^{}]+)\}/g)) references.push(reference);
  return [...new Set(references.map((reference) => reference.toLowerCase()))];
}

export function getReferencedQuestion(name: string, byName: ConditionScope['byName']) {
  while (name) {
    const source = byName.get(name);
    if (source) return source;
    // A reference can point at a whole answer or at a member of it.
    const memberIndex = Math.max(name.lastIndexOf('.'), name.lastIndexOf('['));
    if (memberIndex < 0) return;
    name = name.slice(0, memberIndex);
  }
}

export function inspectConditionExpression(
  expression: unknown, { byName, knownReferences }: ConditionScope, editable = false, target?: SurveyObject,
): QuestionCondition {
  const operand = typeof expression === 'string' ? new ConditionsParser().parseExpression(expression) : undefined;
  const references = typeof expression === 'string' ? getExpressionReferences(expression, operand ?? null) : [];
  const sources = new Set<SurveyElement>();
  const missingReferences: string[] = [];

  for (const reference of references) {
    const source = getReferencedQuestion(reference, byName);
    if (source) sources.add(source);
    else if (!knownReferences.has(reference)) missingReferences.push(reference);
  }

  const referencedQuestions = [...sources];
  return {
    expression,
    references,
    sources: referencedQuestions,
    missingReferences: operand ? missingReferences : [],
    invalidSyntax: !operand,
    editable: editable && operand && !referencedQuestions.some((source) => source === target)
      ? readEditableCondition(operand, byName) : undefined,
  };
}

export function inspectConditions(
  target: SurveyObject, byName: ReadonlyMap<string, SurveyElement>,
  { editable, knownReferences }: { editable: boolean; knownReferences: ReadonlySet<string> },
): ConditionsByProperty {
  const conditions: ConditionsByProperty = {};
  for (const property of questionConditionProperties) {
    const expression = target[property];
    if (expression === undefined || expression === '') continue;
    conditions[property] = inspectConditionExpression(expression, { byName, knownReferences }, editable, target);
  }
  return conditions;
}

export function getConditionQuestions(question: SurveyElement, conditions: QuestionConditions) {
  const seen = new Set<SurveyElement>();
  const questions: SurveyElement[] = [];

  function visit(current: SurveyElement) {
    if (seen.has(current)) return;
    seen.add(current);
    for (const condition of Object.values(conditions.get(current) ?? {})) condition.sources.forEach(visit);
    questions.push(current);
  }

  visit(question);
  return questions;
}

export function getAffectedConditions(
  conditions: QuestionConditions,
  sources: SurveyElement[],
  { removingQuestions = false, choiceValue }: { removingQuestions?: boolean; choiceValue?: string } = {},
) {
  const changed = new Set<SurveyObject>(sources);

  return [...conditions].flatMap(([target, byProperty]) => {
    if (removingQuestions && changed.has(target)) return [];
    return questionConditionProperties.flatMap((property) => {
      const condition = byProperty[property];
      if (!condition?.sources.some((source) => changed.has(source))) return [];
      const { editable } = condition;
      if (choiceValue !== undefined && editable && !usesChoice(editable, changed, choiceValue)) return [];
      return [{ target, property, editable }];
    });
  });
}

function usesChoice(rule: ComposedCondition, sources: ReadonlySet<SurveyObject>, choiceValue: string): boolean {
  if ('children' in rule) return rule.children.some((child) => usesChoice(child, sources, choiceValue));
  return sources.has(rule.source) && rule.value === choiceValue;
}
