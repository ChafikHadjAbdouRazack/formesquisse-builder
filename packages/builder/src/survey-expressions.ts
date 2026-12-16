import { TextPreProcessor, getBuiltInVariableNames } from 'survey-core';
import { getExpressionReferences, inspectConditions } from './question-conditions.js';
import type { ConditionsByProperty, QuestionConditionProperty, QuestionConditions } from './question-conditions.js';
import { getQuestionTitle, isEditableQuestion, isSurveyObject } from './question-types.js';
import type { SurveyElement, SurveyObject } from './question-types.js';
import { getElementNames, getPageTitle, isDynamicPanel, isPanel } from './survey-document.js';
import type { Page, PanelEntry, SurveyDraft } from './survey-document.js';
import { getContainerPath, getSurveyLayout } from './survey-layout.js';
import type { ElementLocation } from './survey-layout.js';
import { getTriggerType } from './survey-triggers.js';
import { matchesValueReference } from './survey-calculations.js';
import { getAdditionalRuleSources } from './survey-rule-sources.js';
import { inspectEndings } from './survey-endings.js';
import { referenceProperty } from './survey-reference-properties.js';

interface ExpressionContext {
  page?: Page;
  element?: SurveyElement;
  templates: PanelEntry[];
}

interface PreservedExpression extends ExpressionContext {
  label: string;
  path: string;
  references: string[];
  managedTrigger?: boolean;
}

export interface SurveyRuleTarget {
  id: string;
  definition: SurveyObject;
  kind: 'page' | 'panel' | 'question';
  title: string;
  parentPath?: string;
  template?: PanelEntry;
  editable: boolean;
}

export function inspectSurveyConditions(draft: SurveyDraft, elements: ElementLocation[]) {
  const scopes = new Map<PanelEntry | undefined, Map<string, SurveyElement>>([[undefined, new Map()]]);
  const locations = new Map<PanelEntry | undefined, ElementLocation[]>();
  for (const location of elements) {
    const { entry, parent: { templates } } = location;
    if (isPanel(entry) && !isDynamicPanel(entry)) continue;
    const template = templates.at(-1);
    const scopedLocations = locations.get(template) ?? [];
    if (!locations.has(template)) locations.set(template, scopedLocations);
    scopedLocations.push(location);
    const byName = scopes.get(template) ?? new Map<string, SurveyElement>();
    if (!scopes.has(template)) scopes.set(template, byName);
    for (const name of getElementNames(entry.definition)) byName.set(name.toLowerCase(), entry.definition);
  }

  const knownReferences = new Set(getBuiltInVariableNames());
  const { calculatedValues } = draft.properties;
  if (Array.isArray(calculatedValues)) {
    for (const value of calculatedValues) {
      if (isSurveyObject(value) && typeof value.name === 'string') knownReferences.add(value.name.toLowerCase());
    }
  }

  const global = scopes.get(undefined)!;
  const scopesByTemplate = new Map<PanelEntry | undefined, {
    byName: ReadonlyMap<string, SurveyElement>;
    knownReferences: ReadonlySet<string>;
    comparisons: ReturnType<typeof getAdditionalRuleSources>;
  }>();

  function registerScope(
    byName: ReadonlyMap<string, SurveyElement>, knownReferences: ReadonlySet<string>, templates: PanelEntry[],
  ) {
    const comparisons = getAdditionalRuleSources(locations, templates, calculatedValues, global);
    for (const [name, reference] of comparisons) {
      if (byName.has(name) && byName.get(name) !== reference.owner) comparisons.delete(name);
    }
    const scope = { byName, knownReferences, comparisons };
    scopesByTemplate.set(templates.at(-1), scope);
    return scope;
  }

  const globalScope = registerScope(global, knownReferences, []);
  const targets: SurveyRuleTarget[] = [];
  const conditions = new Map<SurveyObject, ConditionsByProperty>();

  function add(target: SurveyRuleTarget, templates: PanelEntry[] = []) {
    let context = scopesByTemplate.get(target.template);
    if (!context) {
      const byName = new Map(global);
      const contextualReferences = new Set([...knownReferences, 'panelindex', 'panel', 'parentpanel', 'prevpanel', 'nextpanel']);
      for (const [name, question] of scopes.get(target.template) ?? []) {
        byName.set('panel.' + name, question);
        contextualReferences.add('prevpanel.' + name);
        contextualReferences.add('nextpanel.' + name);
      }
      const parent = templates.at(-2);
      if (parent) for (const name of scopes.get(parent)?.keys() ?? []) contextualReferences.add('parentpanel.' + name);
      context = registerScope(byName, contextualReferences, templates);
    }
    const rules = inspectConditions(target.definition, context.byName, { ...context, editable: target.editable });
    targets.push(target);
    if (Object.keys(rules).length) conditions.set(target.definition, rules);
  }

  for (const page of draft.pages) {
    if (draft.singlePage && draft.pages.length === 1 && Object.keys(page.properties).length === 0) continue;
    const title = getPageTitle(page);
    add({ id: 'page-' + page.id, definition: page.properties, kind: 'page', title, editable: true });
  }
  for (const { entry, parent } of elements) {
    const { definition } = entry;
    const title = getQuestionTitle(definition);
    add({
      id: 'element-' + entry.id,
      definition,
      kind: isPanel(entry) ? 'panel' : 'question',
      title,
      parentPath: getContainerPath(parent),
      template: parent.templates.at(-1),
      editable: isPanel(entry) || isEditableQuestion(definition),
    }, parent.templates);
  }
  return { conditions, targets, globalScope, scopesByTemplate };
}

const templateTextProperties = new Set(['templateTitle', 'templateTabTitle', 'templateDescription']);

export function inspectPreservedExpressions(
  draft: SurveyDraft, conditions: QuestionConditions, elements = getSurveyLayout(draft.pages).elements, formLabel = 'Formulaire',
) {
  const expressions: PreservedExpression[] = [];
  const scopes = new Map(elements.map(({ entry, parent }) => [entry.definition, parent.templates]));
  const managedTriggerExpressions = new Set<string>();
  if (Array.isArray(draft.properties.triggers)) {
    draft.properties.triggers.forEach((definition: unknown, index) => {
      const type = getTriggerType(definition);
      if (type) managedTriggerExpressions.add(`triggers[${index + 1}].expression`);
      if (type === 'runexpression') managedTriggerExpressions.add(`triggers[${index + 1}].runExpression`);
    });
  }

  function add(label: string, path: string, references: string[], context: ExpressionContext) {
    if (references.length) expressions.push({
      ...context, label: `${label} (${path})`, path, references,
      managedTrigger: !context.page && managedTriggerExpressions.has(path),
    });
  }

  function visit(value: unknown, label: string, path: string, context: ExpressionContext, text = false, parent = '') {
    if (Array.isArray(value)) {
      value.forEach((item: unknown, index) => visit(item, label, `${path}[${index + 1}]`, context, text, parent));
    } else if (isSurveyObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        const property = path ? `${path}.${key}` : key;
        const owner = context.element ?? context.page?.properties;
        if (!path && owner && conditions.get(owner)?.[key as QuestionConditionProperty]?.editable) continue;
        const kind = text ? 'text' : referenceProperty(parent, key);
        if (typeof child === 'string' && kind === 'expression') {
          add(label, property, getExpressionReferences(child), context);
        } else if (typeof child === 'string' && kind === 'name' && child && (key !== 'targetQuestion' || context.element?.type === 'filter')) {
          const name = child.toLowerCase();
          add(label, property, context.templates.length ? [name, `panel.${name}`] : [name], context);
        } else if (!path && context.element?.type === 'text' && (key === 'min' || key === 'max')
          && typeof child === 'string' && child.startsWith('=')) {
          add(label, property, getExpressionReferences(child.slice(1)), context);
        } else if (kind === 'text' || kind === 'container') {
          visit(child, label, property, context, kind === 'text', key);
        }
      }
    } else if (text && typeof value === 'string') {
      const references = TextPreProcessor.getTextNames(value).map((name) => name.toLowerCase());
      add(label, path, references, context);
    }
  }

  const endings = inspectEndings(draft, elements);
  for (const { path, references } of endings) add(formLabel, path, references, { templates: [] });
  visit(draft.properties, formLabel, '', { templates: [] });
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
  return { expressions, scopes, endings };
}

export function getCalculationUsages(
  { expressions }: ReturnType<typeof inspectPreservedExpressions>, triggers: unknown, name: string, index: number,
  conditions?: QuestionConditions, targets: SurveyRuleTarget[] = [],
) {
  const ownExpression = `calculatedValues[${index + 1}].expression`;
  const normalized = name.toLowerCase();
  const usages = new Set<string>();
  for (const { path, page, references, label } of expressions) {
    if (!page && path === ownExpression) continue;
    if (references.some((reference) => matchesValueReference(reference, normalized))) usages.add(label);
  }
  for (const target of targets) {
    for (const [property, rule] of Object.entries(conditions?.get(target.definition) ?? {})) {
      if (rule.editable && rule.references.some((reference) => matchesValueReference(reference, normalized))) {
        const path = [target.parentPath, target.title].filter(Boolean).join(' › ');
        usages.add(`${path} (${property})`);
      }
    }
  }
  if (Array.isArray(triggers)) {
    triggers.forEach((definition: unknown, index) => {
      if (getTriggerType(definition) === 'copyvalue' && isSurveyObject(definition) && typeof definition.fromName === 'string'
        && matchesValueReference(definition.fromName, normalized)) {
        usages.add(`Formulaire (triggers[${index + 1}].fromName)`);
      }
    });
  }
  return [...usages];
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
  { removingQuestions = false, removedPage, itemName, columnName, choiceValue, skipManagedTriggers = false, renameEndings }: {
    removingQuestions?: boolean;
    removedPage?: Page;
    itemName?: string;
    columnName?: string;
    choiceValue?: string;
    skipManagedTriggers?: boolean;
    renameEndings?: string[];
  } = {},
) {
  const member = itemName?.toLowerCase();
  const rowReference = columnName && `row.${columnName.toLowerCase()}`;
  return expressions.filter(({ references, page, element, templates, managedTrigger, path }) => {
    if (choiceValue !== undefined && /(?:^|\.)choicesFromQuestion$/.test(path)) return false;
    if (skipManagedTriggers && managedTrigger) return false;
    if (!page && renameEndings?.includes(path)) return false;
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
