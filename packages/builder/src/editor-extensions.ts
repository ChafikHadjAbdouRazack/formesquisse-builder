import type { ComponentType } from 'react';
import type { Model } from 'survey-core';
import type { SurveyObject } from './question-types.js';
import type { SurveyDraft } from './survey-document.js';
import { getSurveyLayout } from './survey-layout.js';

export type FormesquisseChangeSource = 'editor' | 'import' | 'json' | 'undo' | 'redo';

export interface FormesquisseTarget {
  kind: 'survey' | 'page' | 'element';
  pageIndex: number;
  pageName?: string;
  panels: (string | undefined)[];
  index: number;
  properties: SurveyObject;
}

export interface FormesquisseExtensionContext {
  document: SurveyObject;
  selection: FormesquisseTarget;
  readOnly: boolean;
}

export interface FormesquisseOperation {
  kind: 'add' | 'move' | 'property' | 'remove';
  target: FormesquisseTarget;
  previous?: FormesquisseTarget;
  property?: string;
}

export interface FormesquisseChange {
  source: FormesquisseChangeSource;
  before: SurveyObject;
  after: SurveyObject;
  operations: FormesquisseOperation[];
}

export interface FormesquisseExtensions {
  tabs?: readonly { id: string; label: string; component: ComponentType<FormesquisseExtensionContext> }[];
  actions?: readonly {
    id: string;
    label: string;
    disabled?: (context: FormesquisseExtensionContext) => boolean;
    run: (context: FormesquisseExtensionContext) => void;
  }[];
  validate?: (change: FormesquisseChange) => string | undefined;
  onChange?: (change: FormesquisseChange) => void;
  onSelectionChange?: (context: FormesquisseExtensionContext) => void;
  onPreviewModel?: (model: Model) => void;
}

// Numeric ids only survive edits within the same draft. Replacement documents
// use SurveyJS names scoped to their repeating panels.
function targets(draft: SurveyDraft, named: boolean) {
  const result = new Map<string, FormesquisseTarget>();
  result.set('survey', { kind: 'survey', pageIndex: -1, index: -1, panels: [], properties: draft.properties });
  const indices = new Map(draft.pages.map((page, index) => [page, index]));
  const pages = draft.pages.map(({ properties, id }, index) => {
    const pageName = typeof properties.name === 'string' ? properties.name : undefined;
    const key = named ? JSON.stringify(['page', pageName ?? index]) : 'page-' + id;
    const target: FormesquisseTarget = { kind: 'page', pageIndex: index, pageName, index, panels: [], properties };
    result.set(result.has(key) ? key + '-' + index : key, target);
    return target;
  });
  for (const { entry, parent, index } of getSurveyLayout(draft.pages).elements) {
    const page = pages[indices.get(parent.page)!];
    const scope = parent.templates.map(({ definition }) => definition.name);
    const panels = parent.panels.map(({ definition }) => definition.name);
    const key = named ? JSON.stringify(['element', scope, entry.definition.name ?? result.size]) : 'element-' + entry.id;
    result.set(key, { ...page, kind: 'element', panels, index, properties: entry.definition });
  }
  return result;
}

export function describeChange(before: SurveyDraft, after: SurveyDraft, source: FormesquisseChangeSource) {
  const named = source !== 'editor';
  const old = targets(before, named);
  const next = targets(after, named);
  const operations: FormesquisseOperation[] = [];
  for (const [key, target] of next) {
    const previous = old.get(key);
    if (!previous || previous.properties.type !== target.properties.type) {
      operations.push({ kind: 'add', target, previous });
    }
    if (previous && (previous.pageIndex !== target.pageIndex || previous.index !== target.index
      || (named && previous.pageName !== target.pageName)
      || JSON.stringify(previous.panels) !== JSON.stringify(target.panels))) {
      operations.push({ kind: 'move', target, previous });
    }
    const properties = new Set([...Object.keys(previous?.properties ?? {}), ...Object.keys(target.properties)]);
    for (const property of properties) {
      if (JSON.stringify(previous?.properties[property]) !== JSON.stringify(target.properties[property])) {
        operations.push({ kind: 'property', target, previous, property });
      }
    }
  }
  for (const [key, target] of old) {
    if (!next.has(key)) operations.push({ kind: 'remove', target });
  }
  return operations;
}
