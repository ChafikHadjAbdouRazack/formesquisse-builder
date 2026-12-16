import { useId, useMemo } from 'react';
import { Serializer } from 'survey-core';
import type {
  FormesquisseCustomProperty, FormesquissePropertyGroup, FormesquissePropertyValue,
} from './editor-configuration.js';
import type { SurveyObject } from './question-types.js';
import { surveyDestinationKey, surveyLocalesKey, surveyThemeKey } from './survey-document.js';

const reservedNames = new Set([
  'type', 'name', 'pages', 'elements', 'questions', 'templateElements',
  '__proto__', 'constructor', 'prototype', surveyThemeKey, surveyLocalesKey, surveyDestinationKey,
]);

export function getPropertyGroups(groups: readonly FormesquissePropertyGroup[] | undefined,
  target: FormesquissePropertyGroup['target']) {
  const type = typeof target === 'string' ? target : target.type;
  const names = new Set<string>();
  const ids = new Set<string>();

  return (groups ?? []).flatMap((group) => {
    const matches = typeof target === 'string' ? group.target === target
      : typeof group.target === 'object' && group.target.type === type;
    if (!matches || ids.has(group.id)) return [];

    const properties = group.properties.filter(({ name }) => {
      if (!name.trim() || reservedNames.has(name) || names.has(name)) return false;
      const native = Serializer.findProperty(type, name);
      if (native && !native.isCustom) return false;
      names.add(name);
      return true;
    });
    if (!properties.length) return [];

    ids.add(group.id);
    return [{ ...group, properties }];
  });
}

export function CustomProperties({ definition, groups, readOnly, onChange }: {
  definition: SurveyObject;
  groups: readonly FormesquissePropertyGroup[];
  readOnly: boolean;
  onChange: (name: string, value: FormesquissePropertyValue | undefined) => void;
}) {
  return groups.map(({ id, label, properties }) => (
    <details key={id} open aria-label={label} className="fq-custom-property-group fq-option-properties fq-editor-fields">
      <summary data-fq-group={id}>{label}</summary>
      {properties.map((property) => (
        <PropertyControl key={property.name} property={property}
          value={Object.hasOwn(definition, property.name) ? definition[property.name] : undefined}
          readOnly={readOnly} onChange={onChange} />
      ))}
    </details>
  ));
}

function PropertyControl({ property, value, readOnly, onChange }: {
  property: FormesquisseCustomProperty;
  value: unknown;
  readOnly: boolean;
  onChange: (name: string, value: FormesquissePropertyValue | undefined) => void;
}) {
  const id = useId();
  const { name, label, description, editor: Editor } = property;
  const labelledBy = `${id}-label`;
  const describedBy = description ? `${id}-description` : undefined;
  const editorValue = useMemo(() => value !== null && typeof value === 'object' ? structuredClone(value) : value, [value]);

  return (
    <div className="fq-custom-property" data-fq-property={name}>
      <label data-fq-caption="" htmlFor={id} id={labelledBy}>{label}</label>
      {description && <p data-fq-caption="" className="fq-editor-hint" id={describedBy}>{description}</p>}
      <Editor id={id} labelledBy={labelledBy} describedBy={describedBy} readOnly={readOnly}
        value={editorValue}
        onChange={(next) => { if (!readOnly) onChange(name, next); }} />
    </div>
  );
}
