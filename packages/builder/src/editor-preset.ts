import { editorTabs } from './editor-configuration.js';
import type { FormesquisseEditorConfiguration, FormesquisseEditorProperty, FormesquisseEditorTab } from './editor-configuration.js';
import { panelTypes, questionTypes } from './question-types.js';

export const paletteLabels = Object.fromEntries(
  Object.entries({ ...questionTypes, ...panelTypes }).map(([name, type]) => [name, type.label]),
);
export const propertyLabels: Record<FormesquisseEditorProperty, string> = {
  title: 'Libellé', description: 'Description', name: 'Nom technique', isRequired: 'Réponse obligatoire',
  typeSettings: 'Réglages du type', startWithNewLine: 'Retour à la ligne', validators: 'Validations',
  visibleIf: 'Visibilité', enableIf: 'Activation', requiredIf: 'Obligation conditionnelle',
  pageSettings: 'Réglages de page', layout: 'Disposition', customProperties: 'Propriétés personnalisées',
};

export interface FormesquissePreset {
  version: 1;
  name: string;
  locale: 'fr' | 'en';
  direction: 'ltr' | 'rtl';
  tabs: FormesquisseEditorTab[];
  paletteTypes: string[];
  designerProperties: FormesquisseEditorProperty[];
  compact: boolean;
  readOnly: boolean;
  designerNavigation: 'buttons' | 'select';
  previewNavigation: 'select' | 'stepper' | 'form';
  palette: 'auto' | 'collapsible' | 'hidden';
  properties: 'auto' | 'collapsible' | 'hidden';
}

export function createFormesquissePreset(name = 'Auteur'): FormesquissePreset {
  return {
    version: 1, name, locale: 'fr', direction: 'ltr',
    tabs: editorTabs.map(tab => tab.name), paletteTypes: Object.keys(paletteLabels),
    designerProperties: Object.keys(propertyLabels) as FormesquisseEditorProperty[],
    compact: false, readOnly: false, designerNavigation: 'buttons', previewNavigation: 'select',
    palette: 'auto', properties: 'auto',
  };
}

function subset(value: unknown, allowed: readonly string[]) {
  return Array.isArray(value) && value.length <= allowed.length
    && value.every(item => allowed.includes(item)) && new Set(value).size === value.length;
}

export function parseFormesquissePreset(text: string): FormesquissePreset {
  const p = JSON.parse(text);
  const defaults = createFormesquissePreset();
  const panels = ['auto', 'collapsible', 'hidden'];
  if (p?.version !== 1 || Object.keys(p).some(key => !Object.hasOwn(defaults, key))
    || typeof p.name !== 'string' || !p.name.trim()
    || !['fr', 'en'].includes(p.locale) || !['ltr', 'rtl'].includes(p.direction)
    || !subset(p.tabs, defaults.tabs) || !p.tabs.length
    || !subset(p.paletteTypes, defaults.paletteTypes) || !subset(p.designerProperties, defaults.designerProperties)
    || typeof p.compact !== 'boolean' || typeof p.readOnly !== 'boolean'
    || !['buttons', 'select'].includes(p.designerNavigation)
    || !['select', 'stepper', 'form'].includes(p.previewNavigation)
    || !panels.includes(p.palette) || !panels.includes(p.properties)) {
    throw new Error('Préréglage d’interface invalide ou version non prise en charge.');
  }
  return p;
}

// Only data is portable. Host components, callbacks and policies stay local.
export function configurationFromPreset(p: FormesquissePreset, host: FormesquisseEditorConfiguration = {}): FormesquisseEditorConfiguration {
  return {
    ...host, locale: p.locale, direction: p.direction, readOnly: host.readOnly || p.readOnly,
    tabs: p.tabs.filter(tab => !host.tabs || host.tabs.includes(tab)),
    paletteTypes: p.paletteTypes.filter(type => !host.paletteTypes || host.paletteTypes.includes(type)),
    designerProperties: p.designerProperties.filter(key => !host.designerProperties || host.designerProperties.includes(key)),
    palette: { ...host.palette, compact: p.compact },
    designer: {
      pageNavigation: p.designerNavigation,
      palette: host.designer?.palette === 'hidden' ? 'hidden' : p.palette,
      properties: host.designer?.properties === 'hidden' ? 'hidden' : p.properties,
    },
    preview: { ...host.preview, pageNavigation: p.previewNavigation },
  };
}
