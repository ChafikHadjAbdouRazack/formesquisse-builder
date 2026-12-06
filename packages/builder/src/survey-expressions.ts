import { getExpressionReferences } from './question-conditions.js';
import type { QuestionConditions } from './question-conditions.js';
import { getQuestionTitle, isSurveyObject } from './question-types.js';
import type { SurveyElement } from './question-types.js';
import { getElementNames, getPageTitle } from './survey-document.js';
import type { Page, SurveyDraft } from './survey-document.js';
import { getSurveyLayout } from './survey-layout.js';

interface PreservedExpression {
  label: string;
  references: string[];
  page?: Page;
  element?: SurveyElement;
}

export function inspectPreservedExpressions(draft: SurveyDraft, conditions: QuestionConditions) {
  const expressions: PreservedExpression[] = [];

  function visit(value: unknown, label: string, path: string, page?: Page, element?: SurveyElement) {
    if (Array.isArray(value)) {
      value.forEach((item: unknown, index) => visit(item, label, `${path}[${index + 1}]`, page, element));
    } else if (isSurveyObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        const property = path ? `${path}.${key}` : key;
        if (property === 'visibleIf' && element && conditions.get(element)?.editable) continue;
        if (typeof child === 'string' && (key === 'expression' || /(?:If|Expression)$/.test(key))) {
          const references = getExpressionReferences(child);
          if (references.length > 0) expressions.push({ label: `${label} (${property})`, references, page, element });
        } else {
          visit(child, label, property, page, element);
        }
      }
    }
  }

  visit(draft.properties, 'Formulaire', '');
  for (const page of draft.pages) {
    visit(page.properties, getPageTitle(page), '', page);
    for (const { entry: { definition }, parent: { panels } } of getSurveyLayout([page]).elements) {
      const label = [...panels.map((panel) => getQuestionTitle(panel.definition)), getQuestionTitle(definition)].join(' › ');
      visit(definition, label, '', page, definition);
    }
  }
  return expressions;
}

export function getAffectedPreservedExpressions(
  expressions: PreservedExpression[],
  sources: SurveyElement[],
  { removingQuestions = false, removedPage, itemName, columnName }: {
    removingQuestions?: boolean;
    removedPage?: Page;
    itemName?: string;
    columnName?: string;
  } = {},
) {
  const names = sources.flatMap(getElementNames).map((name) => name.toLowerCase());
  const member = itemName?.toLowerCase();
  const rowReference = columnName && `row.${columnName.toLowerCase()}`;
  return expressions.filter(({ references, page, element }) => {
    if (removedPage && removedPage === page || removingQuestions && element && sources.includes(element)) return false;
    if (rowReference && element && sources.includes(element) && references.some((reference) => (
      reference === rowReference || reference.startsWith(`${rowReference}.`) || reference.startsWith(`${rowReference}[`)
    ))) return true;
    return references.some((reference) => names.some((name) => {
      const path = member === undefined ? name : `${name}.${member}`;
      return reference === name || reference.startsWith(`${name}[`)
        || reference === path || reference.startsWith(`${path}.`) || reference.startsWith(`${path}[`);
    }));
  }).map(({ label }) => label);
}
