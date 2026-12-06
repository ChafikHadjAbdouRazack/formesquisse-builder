import { BinaryOperand, ConditionsParser, Const, Variable } from 'survey-core';
import type { Operand } from 'survey-core';
import { getChoiceValue, isChoiceQuestion, isEditableQuestion, isRangeQuestion } from './question-types.js';
import type { Question, SurveyElement } from './question-types.js';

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

export interface EditableCondition {
  source: Question;
  operator: ConditionOperator;
  value: string;
  localToPanel?: boolean;
}

export interface QuestionCondition {
  sources: SurveyElement[];
  editable?: EditableCondition;
}

export type QuestionConditions = ReadonlyMap<SurveyElement, QuestionCondition>;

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

export function createVisibilityExpression({ source, operator, value, localToPanel }: EditableCondition) {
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

  const expected = choice !== undefined ? getChoiceValue(choice) : inputType === 'number' ? Number(value) : value;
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

function readEditableCondition(operand: Operand | undefined, byName: ReadonlyMap<string, SurveyElement>, localToPanel: boolean) {
  if (!(operand instanceof BinaryOperand)) return;

  const left: unknown = operand.leftOperand;
  const right: unknown = operand.rightOperand;
  if (!(left instanceof Variable) || !(right instanceof Const) || right instanceof Variable) return;
  if (left.toString() !== questionReference(left.variable) || !Object.hasOwn(conditionOperators, operand.operator)) return;

  const source = byName.get(left.variable.toLowerCase());
  const value: unknown = right.evaluate();
  if (!source || !isEditableQuestion(source) || source.valueName && source.valueName !== source.name) return;
  if (isChoiceQuestion(source)) {
    if (!source.choices?.some((choice) => getChoiceValue(choice) === value)) return;
  } else {
    const isNumeric = source.type === 'text' && source.inputType === 'number';
    if (typeof value !== (isNumeric ? 'number' : 'string')) return;
  }

  const condition: EditableCondition = { source, operator: operand.operator as ConditionOperator, value: String(value) };
  if (localToPanel) condition.localToPanel = true;
  if (createVisibilityExpression(condition)) return condition;
}

export function getExpressionReferences(expression: string, operand = new ConditionsParser().parseExpression(expression)) {
  const references: string[] = [];
  if (operand) operand.setVariables(references);
  else for (const [, reference] of expression.matchAll(/\{([^{}]+)\}/g)) references.push(reference);
  return references.map((reference) => reference.toLowerCase());
}

export function inspectQuestionConditions(questions: SurveyElement[], localToPanel = false): QuestionConditions {
  const byName = new Map<string, SurveyElement>();
  const prefix = localToPanel ? 'panel.' : '';
  for (const question of questions) if (question.name) byName.set(`${prefix}${question.name.toLowerCase()}`, question);
  const conditions = new Map<SurveyElement, QuestionCondition>();
  const parser = new ConditionsParser();

  for (const question of questions) {
    const expression = question.visibleIf;
    if (typeof expression !== 'string' || !expression) continue;

    const operand = parser.parseExpression(expression);
    const sources = new Set<SurveyElement>();
    for (let name of getExpressionReferences(expression, operand)) {
      // A reference can point at a whole answer or at a member of it.
      while (name) {
        const source = byName.get(name);
        if (source) {
          sources.add(source);
          break;
        }
        const memberIndex = Math.max(name.lastIndexOf('.'), name.lastIndexOf('['));
        if (memberIndex < 0) break;
        name = name.slice(0, memberIndex);
      }
    }

    const editable = isEditableQuestion(question) ? readEditableCondition(operand, byName, localToPanel) : undefined;
    conditions.set(question, { sources: [...sources], editable });
  }

  return conditions;
}

export function getConditionQuestions(question: SurveyElement, conditions: QuestionConditions) {
  const seen = new Set<SurveyElement>();
  const questions: SurveyElement[] = [];

  function visit(current: SurveyElement) {
    if (seen.has(current)) return;
    seen.add(current);
    conditions.get(current)?.sources.forEach(visit);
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
  const changed = new Set(sources);

  return [...conditions].filter(([target, condition]) => {
    if (removingQuestions && changed.has(target)) return false;
    if (!condition.sources.some((source) => changed.has(source))) return false;
    return choiceValue === undefined || !condition.editable || condition.editable.value === choiceValue;
  });
}
