import { useState } from 'react';
import { PreservedProperties } from './question-fields.js';
import { getSurveyText, isEditableText } from './question-types.js';
import type { SurveyElement } from './question-types.js';
import { isPanel } from './survey-document.js';
import { getContainerId, getContainerPath } from './survey-layout.js';
import type { ContainerLocation, ElementLocation } from './survey-layout.js';

export function PanelProperties({ panel, onChange }: {
  panel: SurveyElement;
  onChange: (panel: SurveyElement, fromInput: boolean) => void;
}) {
  const editable = ['type', 'name'];
  if (isEditableText(panel.title)) editable.push('title');
  if (isEditableText(panel.description)) editable.push('description');
  if (panel.startWithNewLine === undefined || typeof panel.startWithNewLine === 'boolean') editable.push('startWithNewLine');

  return (
    <div className="fq-editor-fields">
      <label>
        Titre du panneau
        <input
          value={getSurveyText(panel.title)}
          readOnly={!isEditableText(panel.title)}
          onChange={(event) => onChange({ ...panel, title: event.target.value }, true)}
        />
      </label>
      <label>
        Description du panneau
        <textarea
          rows={2}
          value={getSurveyText(panel.description)}
          readOnly={!isEditableText(panel.description)}
          onChange={(event) => onChange({ ...panel, description: event.target.value }, true)}
        />
      </label>
      <PreservedProperties names={Object.keys(panel).filter((key) => !editable.includes(key))} />
    </div>
  );
}

export function ElementLayout({ element, onChange }: { element: SurveyElement; onChange: (value: boolean) => void }) {
  return (
    <div className="fq-editor-fields fq-layout-setting">
      <label>
        Disposition
        <select value={element.startWithNewLine === false ? 'same' : 'new'} onChange={(event) => onChange(event.target.value === 'new')}>
          <option value="new">Nouvelle ligne</option>
          <option value="same">Même ligne que le précédent</option>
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
      <legend>{panel ? 'Actions du panneau' : 'Actions de la question'}</legend>
      <div className="fq-editor-actions">
        <button className="fq-editor-button" type="button" aria-disabled={index === 0} onClick={() => onReorder(index - 1)}>
          Monter
        </button>
        <button
          className="fq-editor-button"
          type="button"
          aria-disabled={index === parent.container.elements.length - 1}
          onClick={() => onReorder(index + 1)}
        >
          Descendre
        </button>
      </div>
      {options.length > 0 && (
        <div className="fq-editor-fields">
          <label>
            {hasPanels ? 'Déplacer vers' : 'Page de destination'}
            <select value={destination ? destinationId : ''} onChange={(event) => setDestinationId(event.target.value)}>
              <option value="" disabled>{hasPanels ? 'Choisir une page ou un panneau' : 'Choisir une page'}</option>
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
            Déplacer
          </button>
        </div>
      )}
      <div className="fq-editor-actions">
        {onDuplicate && <button className="fq-editor-button" type="button" onClick={onDuplicate}>Dupliquer</button>}
        <button className="fq-editor-button fq-editor-danger" type="button" onClick={onDelete}>
          {panel ? 'Supprimer le panneau' : 'Supprimer la question'}
        </button>
      </div>
    </fieldset>
  );
}
