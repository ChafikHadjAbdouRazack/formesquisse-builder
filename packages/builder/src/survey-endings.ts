import { ConditionsParser, getBuiltInVariableNames, TextPreProcessor } from 'survey-core';
import { getExpressionReferences } from './question-conditions.js';
import { isDisplayElement, isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { isDynamicPanel, isPanel, parseSurveyDocument } from './survey-document.js';
import type { SurveyDraft } from './survey-document.js';
import { getSurveyLayout } from './survey-layout.js';
import { getTriggerVariableNames } from './survey-triggers.js';

// Only survey-level endings have these semantics. A host may use the same
// property names on a page, a question or inside a rule's metadata.
function mapEndings(properties: SurveyObject, map: (value: string, path: string, expression: boolean) => string) {
  function localized(value: unknown, path: string) {
    if (typeof value === 'string') return map(value, path, false);
    if (!isSurveyObject(value)) return value;
    return Object.fromEntries(Object.entries(value).map(([locale, text]) => [
      locale, typeof text === 'string' ? map(text, path + '.' + locale, false) : text,
    ]));
  }

  const next = { ...properties };
  if (typeof properties.navigateToUrl === 'string') next.navigateToUrl = map(properties.navigateToUrl, 'navigateToUrl', false);
  if ('completedHtml' in properties) next.completedHtml = localized(properties.completedHtml, 'completedHtml');
  for (const [key, field] of [['navigateToUrlOnCondition', 'url'], ['completedHtmlOnCondition', 'html']]) {
    const rules = properties[key];
    if (!Array.isArray(rules)) continue;
    next[key] = rules.map((rule: unknown, index) => {
      if (!isSurveyObject(rule)) return rule;
      const path = `${key}[${index + 1}].`;
      const copy = { ...rule };
      if (typeof rule.expression === 'string') copy.expression = map(rule.expression, path + 'expression', true);
      if (field in rule) copy[field] = localized(rule[field], path + field);
      return copy;
    });
  }
  return next;
}

function referenceRoot(name: string) {
  return name.trim().split(/[.\[]/, 1)[0];
}

export function remapEndings(properties: SurveyObject, names: Map<string, string>) {
  return mapEndings(properties, (value, _, expression) => {
    // Skip quoted constants in expressions, but not quoted HTML attributes.
    const pattern = expression ? /'(?:''|[^'])*'|"(?:""|[^"])*"|\{([^{}]+)\}/g : /\{([^{}:]+)\}/g;
    return value.replace(pattern, (token, content?: string) => {
      if (!content) return token;
      const root = referenceRoot(content);
      const replacement = names.get(root.toLowerCase());
      return replacement ? token.replace(root, () => replacement) : token;
    });
  });
}

export function answerName(props: SurveyObject) {
  return typeof props.valueName === 'string' && props.valueName ? props.valueName
    : typeof props.name === 'string' ? props.name : '';
}

export interface Ending {
  path: string;
  references: string[];
  invalid: boolean;
  missing: string[];
  ambiguous: string[];
}

export function inspectEndings(draft: SurveyDraft, elements = getSurveyLayout(draft.pages).elements) {
  const endings: Ending[] = [];
  mapEndings(draft.properties, (value, path, expression) => {
    const operand = expression && value.trim() ? new ConditionsParser().parseExpression(value) : null;
    const references = expression ? getExpressionReferences(value, operand)
      : [...new Set(TextPreProcessor.getTextNames(value).map(name => name.toLowerCase()))];
    const invalid = expression && !!value.trim() && !operand;
    if (references.length || invalid) endings.push({ path, references, invalid, missing: [], ambiguous: [] });
    return value;
  });
  if (!endings.length) return endings;

  const counts = new Map<string, number>();
  function register(name: string) {
    const key = name.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  getBuiltInVariableNames().forEach(register);
  new Set(getTriggerVariableNames(draft.properties.triggers)).forEach(register);
  const calculations = draft.properties.calculatedValues;
  if (Array.isArray(calculations)) {
    for (const item of calculations) if (isSurveyObject(item) && typeof item.name === 'string') register(item.name);
  }
  for (const { entry, parent } of elements) {
    if (parent.templates.length || (isPanel(entry) && !isDynamicPanel(entry)) || isDisplayElement(entry.definition)) continue;
    const name = answerName(entry.definition);
    if (name) register(name);
  }
  for (const ending of endings) {
    for (const reference of ending.references) {
      const root = referenceRoot(reference);
      const count = counts.get(root);
      if ((reference !== root && counts.has(reference)) || (count ?? 0) > 1) ending.ambiguous.push(reference);
      else if (!count) ending.missing.push(reference);
    }
  }
  return endings;
}

export function renamableEndings(endings: Ending[], source: SurveyObject) {
  const key = answerName(source).toLowerCase();
  return endings.filter(item => !item.invalid && !item.ambiguous.length && !item.missing.length
    && item.references.some(reference => referenceRoot(reference) === key)).map(item => item.path);
}

export function documentEndings(document: SurveyObject) {
  if (!document.navigateToUrl && !document.navigateToUrlOnCondition && !document.completedHtml && !document.completedHtmlOnCondition) return [];
  return inspectEndings(parseSurveyDocument(JSON.stringify(document)));
}
