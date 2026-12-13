import { Serializer } from 'survey-core';
import type { ComponentType } from 'react';
import type { FormesquisseEditorDictionary, FormesquisseEditorDirection } from './editor-localization.js';
import type { SurveyElement } from './question-types.js';

export const editorTabs = [
  { name: 'designer', label: 'Concepteur' },
  { name: 'settings', label: 'Réglages' },
  { name: 'rules', label: 'Règles' },
  { name: 'theme', label: 'Thème' },
  { name: 'translations', label: 'Traductions' },
  { name: 'json', label: 'JSON' },
] as const;

export type FormesquisseEditorTab = (typeof editorTabs)[number]['name'];

export type FormesquisseEditorProperty =
  | 'title' | 'description' | 'name' | 'isRequired' | 'typeSettings' | 'startWithNewLine'
  | 'validators' | 'visibleIf' | 'enableIf' | 'requiredIf' | 'pageSettings' | 'layout' | 'customProperties';

export type FormesquissePropertyValue = null | boolean | number | string
  | readonly FormesquissePropertyValue[] | { readonly [key: string]: FormesquissePropertyValue };

export interface FormesquissePropertyEditorProps {
  value: unknown;
  onChange: (value: FormesquissePropertyValue | undefined) => void;
  readOnly: boolean;
  id: string;
  labelledBy: string;
  describedBy?: string;
}

export interface FormesquisseCustomProperty {
  name: string;
  label: string;
  description?: string;
  editor: ComponentType<FormesquissePropertyEditorProps>;
}

export interface FormesquissePropertyGroup {
  id: string;
  label: string;
  target: 'survey' | 'page' | { type: string };
  properties: readonly FormesquisseCustomProperty[];
}

export interface FormesquisseFieldTemplate {
  id: string;
  label: string;
  description?: string;
  definition: SurveyElement;
}

export type FormesquissePaletteItem = (
  | { type: string; template?: never }
  | { template: string; type?: never }
) & { label?: string };

export interface FormesquissePaletteGroup {
  id: string;
  label: string;
  items: readonly FormesquissePaletteItem[];
}

export interface FormesquissePaletteCategory {
  id: string;
  label: string;
  items: readonly (FormesquissePaletteItem | FormesquissePaletteGroup)[];
}

export interface FormesquissePaletteConfiguration {
  compact?: boolean;
  categories?: readonly FormesquissePaletteCategory[];
}

export interface FormesquisseEditorAppearance {
  accentColor?: string;
  accentTextColor?: string;
  textColor?: string;
  borderColor?: string;
  panelBackground?: string;
  panelRadius?: string;
}

export interface FormesquissePreviewConfiguration {
  inspectHiddenElements?: boolean;
  zoom?: boolean;
  pageNavigation?: 'select' | 'stepper' | 'form';
}

type PanelVisibility = 'auto' | 'collapsible' | 'hidden';

export interface FormesquisseDesignerConfiguration {
  pageNavigation?: 'buttons' | 'select';
  palette?: PanelVisibility;
  properties?: PanelVisibility;
}

export interface FormesquisseJsonEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  invalid: boolean;
  id: string;
  labelledBy: string;
  describedBy: string;
}

export interface FormesquisseEditorConfiguration {
  extensions?: import('./editor-extensions.js').FormesquisseExtensions;
  locale?: string;
  messages?: FormesquisseEditorDictionary;
  direction?: FormesquisseEditorDirection;
  appearance?: FormesquisseEditorAppearance;
  preview?: FormesquissePreviewConfiguration;
  designer?: FormesquisseDesignerConfiguration;
  jsonEditor?: ComponentType<FormesquisseJsonEditorProps>;
  tabs?: readonly FormesquisseEditorTab[];
  paletteTypes?: readonly string[];
  palette?: FormesquissePaletteConfiguration;
  designerProperties?: readonly FormesquisseEditorProperty[];
  propertyGroups?: readonly FormesquissePropertyGroup[];
  fieldTemplates?: readonly FormesquisseFieldTemplate[];
  readOnly?: boolean;
}

export function getPaletteType({ type, inputType }: SurveyElement) {
  return type === 'text' && (inputType === 'number' || inputType === 'date') ? inputType : type;
}

export function getFieldTemplates({ paletteTypes, fieldTemplates }: FormesquisseEditorConfiguration) {
  const templates = new Map<string, FormesquisseFieldTemplate>();
  for (const template of fieldTemplates ?? []) {
    const { id, label, definition } = template;
    const type = definition.type;
    if (!id.trim() || !label.trim() || templates.has(id) || type === 'paneldynamic') continue;
    if (paletteTypes && !paletteTypes.includes(getPaletteType(definition))) continue;
    if (!Serializer.isDescendantOf(type, 'question') || !Serializer.isCreatableClass(type)) continue;
    templates.set(id, template);
  }
  return [...templates.values()];
}
