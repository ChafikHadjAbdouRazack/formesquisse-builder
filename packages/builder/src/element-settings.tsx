import { useId, useState } from 'react';
import { settings } from 'survey-core';
import { useEditorLocalization } from './editor-localization.js';
import type { FormesquisseEditorProperty } from './editor-configuration.js';
import { InputExpressionSetting } from './input-expression-setting.js';
import { elementLayoutProperties } from './layout-settings.js';
import { PreservedProperties } from './question-fields.js';
import { getSurveyText, isEditableText, isSurveyObject } from './question-types.js';
import type { SurveyElement } from './question-types.js';
import { isDynamicPanel, isPanel } from './survey-document.js';
import type { PanelEntry } from './survey-document.js';
import { getContainerId, getContainerPath } from './survey-layout.js';
import type { ContainerLocation, ElementLocation } from './survey-layout.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';
import { applySettings } from './survey-settings.js';

export function PanelProperties({ panel, references, occurrenceReferences, showProperty, onChange, customPropertyNames }: {
  panel: PanelEntry;
  references: SurveyReferenceOptions;
  occurrenceReferences: SurveyReferenceOptions;
  showProperty: (property: FormesquisseEditorProperty) => boolean;
  onChange: (panel: SurveyElement, fromInput: boolean) => void;
  customPropertyNames: ReadonlySet<string>;
}) {
  const { t } = useEditorLocalization();
  const { definition } = panel;
  const dynamic = isDynamicPanel(panel);
  const limit = settings.panel.maxPanelCount;
  const canSetCount = !definition.dataSource && !(isSurveyObject(definition.bindings) && definition.bindings.panelCount);
  const editableCounts = dynamic && canSetCount
    && panelCountFields.every(({ key }) => {
      const value = definition[key];
      return value === undefined || typeof value === 'number' && Number.isSafeInteger(value) && value <= limit;
    });
  const editable = ['type', 'name'];
  if (isEditableText(definition.title)) editable.push('title');
  if (isEditableText(definition.description)) editable.push('description');
  if (definition.startWithNewLine === undefined || typeof definition.startWithNewLine === 'boolean') editable.push('startWithNewLine');
  if (showProperty('layout')) editable.push(...elementLayoutProperties(definition));
  if (showProperty('typeSettings') && dynamic) {
    if (editableCounts) editable.push(...panelCountFields.map(({ key }) => key));
    if (canSetCount && isEditableText(definition.panelCountExpression)) editable.push('panelCountExpression');
    if (isEditableText(definition.templateVisibleIf)) editable.push('templateVisibleIf');
  }

  return (
    <div className="fq-editor-fields">
      {showProperty('title') && <SurveyReferenceField propertyKey="title"
        label={t('Titre du panneau')} value={getSurveyText(definition.title)} readOnly={!isEditableText(definition.title)} references={references}
        onChange={(title, fromInput) => onChange({ ...definition, title }, fromInput)}
      />}
      {showProperty('description') && <SurveyReferenceField propertyKey="description"
        label={t('Description du panneau')} rows={2} value={getSurveyText(definition.description)} readOnly={!isEditableText(definition.description)}
        references={references} onChange={(description, fromInput) => onChange({ ...definition, description }, fromInput)}
      />}
      {showProperty('typeSettings') && dynamic && (editableCounts ? <PanelCounts panel={definition} limit={limit} onChange={onChange} /> : (
        <p className="fq-editor-hint">{t('Les réglages d’occurrences importés sont conservés dans l’onglet JSON.')}</p>
      ))}
      {showProperty('typeSettings') && dynamic && (
        <details className="fq-option-properties">
          <summary>{t('Expressions des occurrences')}</summary>
          <div className="fq-editor-fields">
            {canSetCount && <InputExpressionSetting propertyKey="panelCountExpression" label={t('Nombre d’occurrences calculé')}
              value={definition.panelCountExpression} references={references}
              onChange={(panelCountExpression) => onChange(applySettings(definition, { panelCountExpression }), false)} />}
            <InputExpressionSetting propertyKey="templateVisibleIf" label={t('Afficher une occurrence si')} value={definition.templateVisibleIf}
              references={occurrenceReferences}
              onChange={(templateVisibleIf) => onChange(applySettings(definition, { templateVisibleIf }), false)} />
          </div>
        </details>
      )}
      <PreservedProperties names={Object.keys(definition).filter((key) => !editable.includes(key) && !customPropertyNames.has(key))} />
    </div>
  );
}

const panelCountFields = [
  { key: 'minPanelCount', label: 'Nombre minimal d’occurrences', min: 0 },
  { key: 'panelCount', label: 'Nombre initial d’occurrences', min: 0 },
  { key: 'maxPanelCount', label: 'Nombre maximal d’occurrences', min: 1 },
] as const;

function PanelCounts({ panel, limit, onChange }: {
  panel: SurveyElement;
  limit: number;
  onChange: (panel: SurveyElement, fromInput: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const current = [panel.minPanelCount ?? 0, panel.panelCount ?? panel.minPanelCount ?? 0, panel.maxPanelCount ?? limit];
  const [values, setValues] = useState(() => current.map(String));
  const counts = values.map((value) => value === '' ? NaN : Number(value));
  const [minimum, initial, maximum] = counts;
  const invalid = panelCountFields.map(({ min }, index) => !Number.isSafeInteger(counts[index]) || counts[index] < min || counts[index] > limit);
  const inconsistent = !invalid.some(Boolean) && (minimum > initial || initial > maximum);
  const error = invalid.some(Boolean) ? `Saisissez des nombres entiers de 0 à ${limit}, avec un maximum d’au moins une occurrence.`
    : inconsistent ? 'Le nombre initial doit se situer entre le minimum et le maximum.' : undefined;
  const changed = counts.some((count, index) => count !== current[index]);

  function apply() {
    if (error || !changed) return;
    const next = { ...panel };
    panelCountFields.forEach(({ key }, index) => {
      const startingCountChangesWithMinimum = key === 'panelCount' && panel.panelCount === undefined && initial !== minimum;
      if (counts[index] !== current[index] || startingCountChangesWithMinimum) next[key] = counts[index];
    });
    onChange(next, false);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Occurrences du panneau')}</legend>
      {panelCountFields.map(({ key, label, min }, index) => (
        <label data-fq-property={key} key={key}>
          {t(label)}
          <input
            type="number"
            min={min}
            max={limit}
            value={values[index]}
            aria-invalid={invalid[index] || inconsistent || undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              const next = event.target.value;
              setValues((previous) => previous.map((value, field) => field === index ? next : value));
            }}
          />
        </label>
      ))}
      {error && <p className="fq-field-error" id={errorId} role="status">{error}</p>}
      <button className="fq-editor-button" type="button" disabled={!changed || Boolean(error)} onClick={apply}>
        {t('Appliquer les occurrences')}
      </button>
    </fieldset>
  );
}

export function ElementLayout({ element, onChange }: { element: SurveyElement; onChange: (value: boolean) => void }) {
  const { t } = useEditorLocalization();
  return (
    <div className="fq-editor-fields fq-layout-setting">
      <label data-fq-property="startWithNewLine">
        {t('Disposition')}
        <select value={element.startWithNewLine === false ? 'same' : 'new'} onChange={(event) => onChange(event.target.value === 'new')}>
          <option value="new">{t('Nouvelle ligne')}</option>
          <option value="same">{t('Même ligne que le précédent')}</option>
        </select>
      </label>
    </div>
  );
}

export function ElementActions({ location, destinations, onReorder, onMove, onDuplicate, onDelete }: {
  location: ElementLocation;
  destinations: ContainerLocation[];
  onReorder: (position: number) => void;
  onMove: (destination: ContainerLocation) => void;
  onDuplicate?: () => void;
  onDelete: () => void;
}) {
  const { t } = useEditorLocalization();
  const [destinationId, setDestinationId] = useState('');
  const options = destinations.map((destination) => ({
    destination,
    id: getContainerId(destination.container),
    path: getContainerPath(destination),
  }));
  const destination = options.find(({ id }) => id === destinationId)?.destination;
  const { index, entry, parent } = location;
  const panel = isPanel(entry);
  const hasPanels = destinations.some(({ container }) => isPanel(container));

  return (
    <fieldset className="fq-question-actions fq-editor-fields">
      <legend>{panel ? t('Actions du panneau') : t('Actions de la question')}</legend>
      <div className="fq-editor-actions">
        <button className="fq-editor-button" type="button" aria-disabled={index === 0} onClick={() => onReorder(index - 1)}>
          {t('Monter')}
        </button>
        <button
          className="fq-editor-button"
          type="button"
          aria-disabled={index === parent.container.elements.length - 1}
          onClick={() => onReorder(index + 1)}
        >
          {t('Descendre')}
        </button>
      </div>
      {options.length > 0 && (
        <div className="fq-editor-fields">
          <label>
            {hasPanels ? t('Déplacer vers') : t('Page de destination')}
            <select value={destination ? destinationId : ''} onChange={(event) => setDestinationId(event.target.value)}>
              <option value="" disabled>{hasPanels ? t('Choisir une page ou un panneau') : t('Choisir une page')}</option>
              {options.map(({ id, path, destination: { container } }) => (
                <option key={id} value={id}>
                  {path}{options.some((other) => other.id !== id && other.path === path) && (
                    ` (${(isPanel(container) ? container.definition.name : getSurveyText(container.properties.name)) || id})`
                  )}
                </option>
              ))}
            </select>
          </label>
          <button className="fq-editor-button" type="button" disabled={!destination} onClick={() => destination && onMove(destination)}>
            {t('Déplacer')}
          </button>
        </div>
      )}
      <div className="fq-editor-actions">
        {onDuplicate && <button className="fq-editor-button" type="button" onClick={onDuplicate}>{t('Dupliquer')}</button>}
        <button className="fq-editor-button fq-editor-danger" type="button" onClick={onDelete}>
          {panel ? t('Supprimer le panneau') : t('Supprimer la question')}
        </button>
      </div>
    </fieldset>
  );
}
