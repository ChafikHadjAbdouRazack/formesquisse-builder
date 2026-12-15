import { isSurveyObject } from './question-types.js';
import type { SurveyElement, SurveyObject } from './question-types.js';
import { getElementNames, isDynamicPanel, isPanel } from './survey-document.js';
import type { ElementEntry, Page } from './survey-document.js';
import { getSurveyLayout } from './survey-layout.js';
import { referenceProperty } from './survey-reference-properties.js';

export function copyTitle(title: unknown, fallback: string, suffix: string) {
  if (!isSurveyObject(title)) return fallback + suffix;
  return Object.fromEntries(Object.entries(title).map(([locale, text]) => [
    locale, typeof text !== 'string' || !text ? text
      : text + (locale === 'fr' ? ' (copie)' : locale === 'en' ? ' (copy)' : suffix),
  ]));
}

// Only rewrite SurveyJS references. In particular, literal choice values and
// custom metadata that happen to contain a field name must survive the copy.
export function remap(object: SurveyObject, names: Map<string, string>) {
  function reference(token: string, root: string) {
    const replacement = names.get(root.toLowerCase());
    return replacement ? '{' + replacement : token;
  }
  function visit(value: unknown, parent = '', text = false): unknown {
    if (typeof value === 'string' && text) return value.replace(/\{([^{}.[\]]+)(?=[.\[}])/g, reference);
    if (Array.isArray(value)) return value.map(item => visit(item, parent, text));
    if (!isSurveyObject(value)) return value;
    return Object.fromEntries(Object.entries(value).map(([key, child]) => {
      const kind = text ? 'text' : referenceProperty(parent, key);
      if (typeof child === 'string') {
        if (parent === 'triggers' && (key === 'gotoName' || key === 'fromName' || key === 'name'
          || (key === 'setToName' && value.isVariable !== true))) {
          return [key, child.replace(/^[^.[\]]+/, root => names.get(root.toLowerCase()) ?? root)];
        }
        if (kind === 'name' || (value === object && key === 'valueName')) {
          return [key, names.get(child.toLowerCase()) ?? child];
        }
        if (kind === 'expression'
          || ((key === 'min' || key === 'max') && child.startsWith('='))) {
          // Quoted constants in conditions are not references.
          return [key, child.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\{([^{}.[\]]+)(?=[.\[}])/g,
            (token, root) => root ? reference(token, root) : token)];
        }
      }
      return [key, kind === 'text' || kind === 'container' ? visit(child, key, kind === 'text') : child];
    }));
  }
  return visit(object) as SurveyObject;
}

export function duplicatePage(source: Page, id: number, name: string, title: unknown,
  nextIdentity: (kind: 'question' | 'panel') => { id: number; name: string }) {
  const copy: Page = structuredClone(source);
  copy.id = id;
  const names = new Map<string, string>();
  const { elements } = getSurveyLayout([copy]);
  // Allocate all global names before resolving forward references. Each dynamic
  // panel already has a separate scope for its template's local field names.
  for (const { entry, parent } of elements) {
    const identity = nextIdentity(isPanel(entry) ? 'panel' : 'question');
    entry.id = identity.id;
    if (parent.templates.length) continue;
    const element = entry.definition;
    for (const old of getElementNames(element)) {
      if (!names.has(old.toLowerCase())) names.set(old.toLowerCase(), identity.name);
    }
    if (element.name) element.name = identity.name;
  }
  function update(entries: ElementEntry[], scope: Map<string, string>) {
    for (const entry of entries) {
      entry.definition = remap(entry.definition, scope) as SurveyElement;
      if (!isPanel(entry)) continue;
      if (isDynamicPanel(entry)) {
        const nested = new Map(scope);
        for (const field of elements) {
          if (field.parent.templates.at(-1) === entry) {
            for (const local of getElementNames(field.entry.definition)) nested.delete(local.toLowerCase());
          }
        }
        update(entry.elements, nested);
      } else update(entry.elements, scope);
    }
  }
  update(copy.elements, names);
  copy.properties = remap({ ...copy.properties, name, title }, names);
  return copy;
}
