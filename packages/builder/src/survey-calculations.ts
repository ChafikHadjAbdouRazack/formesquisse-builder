import { ExpressionRunner, FunctionFactory, TextPreProcessor, ValueGetter, getBuiltInVariableNames } from 'survey-core';
import { getRules, lintSurvey } from 'survey-core/linter';
import type { LintSeverity } from 'survey-core/linter';
import { canReferenceName } from './question-conditions.js';
import { isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { getTriggerVariableNames } from './survey-triggers.js';

interface AnswerName {
  name: string;
  valueName: string;
}

const builtInNames = getBuiltInVariableNames();

export function getCalculationScope(questions: AnswerName[], triggers: unknown) {
  const references = new Set([
    ...builtInNames,
    ...getTriggerVariableNames(triggers),
    ...questions.map(({ valueName }) => valueName.toLowerCase()),
  ]);
  return {
    references,
    reservedNames: new Set([...references, ...questions.map(({ name }) => name.toLowerCase())]),
  };
}

export interface SurveyCalculation {
  index: number;
  definition?: SurveyObject;
  name: string;
  expression: string;
  nameError?: string;
  expressionError?: string;
  missingReferences: string[];
  unknownFunctions: string[];
}

const calculationRules = Object.fromEntries<LintSeverity>(getRules().map(({ id }) => [
  id, id === 'cycle/calculated-value' || id === 'name/reserved' ? 'error' : 'off',
]));
const valueGetter = new ValueGetter();

export function canInsertReference(name: string) {
  return canReferenceName(name) && TextPreProcessor.getTextNames(`{${name}}`)[0] === name;
}

export function matchesValueReference(reference: string, name: string) {
  const { lowerName, lowerPrefixes } = valueGetter.getNameInfo(reference);
  return lowerName === name || lowerPrefixes.includes(name);
}

export function inspectSurveyCalculations(list: unknown, scope: ReturnType<typeof getCalculationScope>): SurveyCalculation[] {
  if (!Array.isArray(list) || !list.length) return [];

  const definitions = (list as unknown[]).map((item) => isSurveyObject(item) ? item : undefined);
  const counts = new Map<string, number>();
  for (const item of definitions) {
    if (typeof item?.name !== 'string' || !item.name.trim()) continue;
    const name = item.name.trim().toLowerCase();
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  const reserved = new Set(builtInNames);
  const cycles = new Map<string, string>();
  const { findings } = lintSurvey({ calculatedValues: definitions.filter(Boolean) }, { rules: calculationRules });
  for (const finding of findings) {
    if (finding.ruleId === 'name/reserved' && finding.elementName) {
      reserved.add(finding.elementName.toLowerCase());
    } else if (finding.ruleId === 'cycle/calculated-value') {
      const { names, cycle } = finding.messageData as { names: string[]; cycle: string[] };
      const message = `Dépendance circulaire (${cycle.join(' → ')}).`;
      for (const name of names) cycles.set(name.toLowerCase(), message);
    }
  }

  return definitions.map((definition, index) => {
    const name = typeof definition?.name === 'string' ? definition.name : '';
    const expression = typeof definition?.expression === 'string' ? definition.expression : '';
    const normalized = name.toLowerCase();
    const nameError = !name.trim() ? 'Saisissez un nom technique.'
      : !canInsertReference(name) ? 'Ce nom est incompatible avec les références SurveyJS.'
        : reserved.has(normalized) ? 'Ce nom est réservé par SurveyJS.'
          : scope.reservedNames.has(normalized) || (counts.get(normalized) ?? 0) > 1 ? 'Ce nom est déjà utilisé dans le formulaire.'
            : undefined;
    const runner = expression.trim() ? new ExpressionRunner(expression) : undefined;
    const references = runner?.getVariables() ?? [];
    const refersToSelf = Boolean(normalized) && references.some((reference) => reference.toLowerCase() === normalized);
    const expressionError = !runner ? 'Saisissez une expression.'
      : !runner.canRun() ? 'Syntaxe SurveyJS invalide.'
        : cycles.get(normalized) ?? (refersToSelf ? `Dépendance circulaire (${name} → ${name}).` : undefined);
    const missingReferences = references.filter((reference) => {
      const { lowerName, lowerPrefixes } = valueGetter.getNameInfo(reference);
      return ![lowerName, ...lowerPrefixes].some((candidate) => scope.references.has(candidate) || counts.has(candidate));
    });
    const unknownFunctions = (runner?.getFunctionNames() ?? []).filter((name) => !FunctionFactory.Instance.hasFunction(name));
    return { index, definition, name, expression, nameError, expressionError, missingReferences, unknownFunctions };
  });
}
