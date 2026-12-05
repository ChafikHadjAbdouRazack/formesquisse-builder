import { BinaryOperand, ConditionsParser, Const, Variable } from 'survey-core';
import type { Operand } from 'survey-core';
import type { Question } from './question-types.js';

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
}

interface QuestionCondition {
  sources: Question[];
  editable?: EditableCondition;
}

export type QuestionConditions = ReadonlyMap<Question, QuestionCondition>;

export function getConditionOperators(question: Question): readonly ConditionOperator[] {
  if (question.type === 'checkbox') return ['contains', 'notcontains'];
  if (question.type === 'text' && question.inputType) {
    return ['equal', 'notequal', 'greater', 'greaterorequal', 'less', 'lessorequal'];
  }
  if (question.type === 'text' || question.type === 'comment') {
    return ['equal', 'notequal', 'contains', 'notcontains'];
  }
  return ['equal', 'notequal'];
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

export function createVisibilityExpression({ source, operator, value }: EditableCondition) {
  if (!canReferenceName(source.name) || !getConditionOperators(source).includes(operator) || !value.trim()) return;
  if ('choices' in source && !source.choices.some((choice) => choice.value === value)) return;

  const inputType = source.type === 'text' ? source.inputType : undefined;
  if (inputType === 'date') {
    const day = new Date(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(day.getTime()) || !day.toISOString().startsWith(value)) {
      return;
    }
  }

  const expected = inputType === 'number' ? Number(value) : value;
  if (typeof expected === 'number' && !Number.isFinite(expected)) return;

  const literal = typeof expected === 'number' ? String(expected) : `'${expected.replace(/['"]/g, '\\$&')}'`;
  const expression = `${questionReference(source.name)} ${conditionOperators[operator].symbol} ${literal}`;
  const parsed = new ConditionsParser().parseExpression(expression);
  // SurveyJS normalizes some operator spellings even inside string literals.
  if (parsed instanceof BinaryOperand && parsed.rightOperand instanceof Const && parsed.rightOperand.evaluate() === expected) {
    return expression;
  }
}

function readEditableCondition(operand: Operand | undefined, byName: ReadonlyMap<string, Question>) {
  if (!(operand instanceof BinaryOperand)) return;

  const left: unknown = operand.leftOperand;
  const right: unknown = operand.rightOperand;
  if (!(left instanceof Variable) || !(right instanceof Const) || right instanceof Variable) return;
  if (left.toString() !== questionReference(left.variable) || !Object.hasOwn(conditionOperators, operand.operator)) return;

  const source = byName.get(left.variable.toLowerCase());
  const value: unknown = right.evaluate();
  if (!source || (source.type === 'text' && source.inputType === 'number' ? typeof value !== 'number' : typeof value !== 'string')) {
    return;
  }

  const condition = { source, operator: operand.operator as ConditionOperator, value: String(value) };
  if (createVisibilityExpression(condition)) return condition;
}

export function inspectQuestionConditions(questions: Question[]): QuestionConditions {
  const byName = new Map(questions.map((question) => [question.name.toLowerCase(), question]));
  const conditions = new Map<Question, QuestionCondition>();
  const parser = new ConditionsParser();

  for (const question of questions) {
    const expression = question.visibleIf;
    if (!expression) continue;

    const operand = parser.parseExpression(expression);
    const references: string[] = [];
    if (operand) {
      operand.setVariables(references);
    } else {
      for (const [, reference] of expression.matchAll(/\{([^{}]+)\}/g)) references.push(reference);
    }

    const sources = new Set<Question>();
    for (const reference of references) {
      let name = reference.toLowerCase();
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

    conditions.set(question, { sources: [...sources], editable: readEditableCondition(operand, byName) });
  }

  return conditions;
}

export function getConditionQuestions(question: Question, conditions: QuestionConditions) {
  const seen = new Set<Question>();
  const questions: Question[] = [];

  function visit(current: Question) {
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
  sources: Question[],
  { removingQuestions = false, choiceValue }: { removingQuestions?: boolean; choiceValue?: string } = {},
) {
  const changed = new Set(sources);

  return [...conditions].filter(([target, condition]) => {
    if (removingQuestions && changed.has(target)) return false;
    if (!condition.sources.some((source) => changed.has(source))) return false;
    return choiceValue === undefined || !condition.editable || condition.editable.value === choiceValue;
  });
}
