import { getExpressionReferences, inspectQuestionConditions } from './question-conditions.js';
import type { ConditionsByProperty, QuestionConditionProperty, QuestionConditions } from './question-conditions.js';
import { getQuestionTitle, isSurveyObject } from './question-types.js';
import type { SurveyElement } from './question-types.js';
import { getElementNames, getPageTitle, isDynamicPanel } from './survey-document.js';
import type { Page, PanelEntry, SurveyDraft } from './survey-document.js';
import { getSurveyLayout } from './survey-layout.js';
import type { ElementLocation } from './survey-layout.js';

interface ExpressionContext {
  page?: Page;
  element?: SurveyElement;
  templates: PanelEntry[];
}

interface PreservedExpression extends ExpressionContext {
  label: string;
  references: string[];
}

export function inspectSurveyConditions(elements: ElementLocation[]) {
  const scopes = new Map<PanelEntry | undefined, SurveyElement[]>();
  const conditions = new Map<SurveyElement, ConditionsByProperty>();
  for (const { entry, parent } of elements) {
    const template = parent.templates.at(-1);
    const questions = scopes.get(template) ?? [];
    if (!scopes.has(template)) scopes.set(template, questions);
    questions.push(entry.definition);
  }
  for (const [template, questions] of scopes) {
    for (const [element, condition] of inspectQuestionConditions(questions, Boolean(template))) conditions.set(element, condition);
  }
  return conditions;
}

const templateTextProperties = new Set(['templateTitle', 'templateTabTitle', 'templateDescription']);
const elementTextProperties = new Set(['title', 'description', 'html']);

export function inspectPreservedExpressions(draft: SurveyDraft, conditions: QuestionConditions, elements = getSurveyLayout(draft.pages).elements) {
  const expressions: PreservedExpression[] = [];
  const scopes = new Map(elements.map(({ entry, parent }) => [entry.definition, parent.templates]));

  function add(label: string, path: string, references: string[], context: ExpressionContext) {
    if (references.length) expressions.push({ ...context, label: `${label} (${path})`, references });
  }

  function visit(value: unknown, label: string, path: string, context: ExpressionContext, text = false) {
    if (Array.isArray(value)) {
      value.forEach((item: unknown, index) => visit(item, label, `${path}[${index + 1}]`, context, text));
    } else if (isSurveyObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        const property = path ? `${path}.${key}` : key;
        if (!path && context.element && conditions.get(context.element)?.[key as QuestionConditionProperty]?.editable) continue;
        if (typeof child === 'string' && (key === 'expression' || /(?:If|Expression)$/.test(key))) {
          add(label, property, getExpressionReferences(child), context);
        } else {
          visit(child, label, property, context, text || context.templates.length > 0 && elementTextProperties.has(key));
        }
      }
    } else if (text && typeof value === 'string') {
      const references = [...value.matchAll(/\{([^{}]+)\}/g)].map(([, name]) => name.toLowerCase());
      add(label, path, references, context);
    }
  }

  visit(draft.properties, 'Formulaire', '', { templates: [] });
  for (const page of draft.pages) {
    visit(page.properties, getPageTitle(page), '', { page, templates: [] });
  }
  for (const { entry, parent: { page, panels, templates } } of elements) {
    const { definition } = entry;
    const label = [...panels.map((panel) => getQuestionTitle(panel.definition)), getQuestionTitle(definition)].join(' › ');
    const context = { page, element: definition, templates };
    if (!isDynamicPanel(entry)) {
      visit(definition, label, '', context);
      continue;
    }

    const templateContext = { ...context, templates: [...templates, entry] };
    for (const [key, value] of Object.entries(definition)) {
      if (templateTextProperties.has(key)) visit(value, label, key, templateContext, true);
      else if (key === 'templateVisibleIf' && typeof value === 'string') add(label, key, getExpressionReferences(value), templateContext);
      else if (key === 'keyName' && typeof value === 'string') add(label, key, [`panel.${value.toLowerCase()}`], templateContext);
      else if (key === 'defaultPanelValue' || key === 'defaultValue') {
        const records = Array.isArray(value) ? value : [value];
        const names = new Set(records.filter(isSurveyObject).flatMap(Object.keys));
        add(label, key, [...names].map((name) => `panel.${name.toLowerCase()}`), templateContext);
      } else {
        visit({ [key]: value }, label, '', context);
      }
    }
  }
  return { expressions, scopes };
}

function scopedNames(source: SurveyElement, sourceTemplates: PanelEntry[], context: PanelEntry[]) {
  let names = getElementNames(source).map((name) => name.toLowerCase());
  const relative: string[] = [];
  for (let index = sourceTemplates.length - 1; index >= 0; index -= 1) {
    const template = sourceTemplates[index];
    if (template === context.at(-1)) {
      for (const name of names) relative.push(`panel.${name}`, `prevpanel.${name}`, `nextpanel.${name}`);
    }
    if (template === context.at(-2)) for (const name of names) relative.push(`parentpanel.${name}`);
    const groupName = getElementNames(template.definition).at(-1)?.toLowerCase();
    names = groupName ? names.map((name) => `${groupName}.${name}`) : [];
  }
  return [...names, ...relative];
}

export function getAffectedPreservedExpressions(
  { expressions, scopes }: ReturnType<typeof inspectPreservedExpressions>,
  sources: SurveyElement[],
  { removingQuestions = false, removedPage, itemName, columnName }: {
    removingQuestions?: boolean;
    removedPage?: Page;
    itemName?: string;
    columnName?: string;
  } = {},
) {
  const member = itemName?.toLowerCase();
  const rowReference = columnName && `row.${columnName.toLowerCase()}`;
  return expressions.filter(({ references, page, element, templates }) => {
    if (removedPage && removedPage === page || removingQuestions && element && sources.includes(element)) return false;
    if (rowReference && element && sources.includes(element) && references.some((reference) => (
      reference === rowReference || reference.startsWith(`${rowReference}.`) || reference.startsWith(`${rowReference}[`)
    ))) return true;
    return sources.some((source) => {
      const names = scopedNames(source, scopes.get(source) ?? [], templates);
      return references.some((reference) => names.some((name) => {
        const path = member === undefined ? name : `${name}.${member}`;
        const indexed = reference.replace(/\[[^\]]*\](?=\.)/g, '');
        return reference === name || reference.startsWith(`${name}[`)
          || indexed === path || indexed.startsWith(`${path}.`) || indexed.startsWith(`${path}[`);
      }));
    });
  }).map(({ label }) => label);
}
