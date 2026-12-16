import { DragOverlay, pointerWithin, useDndContext, useDraggable } from '@dnd-kit/core';
import type { CollisionDetection, Modifier } from '@dnd-kit/core';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { getContainerId, getContainerPath, type ContainerLocation } from './survey-layout.js';
import { getPageTitle } from './survey-document.js';
import { getQuestionTitle } from './question-types.js';
import type { Container } from './survey-document.js';
import { useEditorLocalization } from './editor-localization.js';
import type { FormesquissePaletteConfiguration, FormesquissePaletteItem } from './editor-configuration.js';

export interface PaletteEntry {
  id: string;
  label: string;
  description?: string;
  icon: string;
  onAdd: (container?: Container, index?: number) => boolean | undefined;
}

type Insert = (item: PaletteEntry, destination: ContainerLocation, position: number) => void;

export function QuestionPalette({ entries, configuration, readOnly, containers, initial, onInsert, onMissing }: {
  containers: ContainerLocation[];
  initial: Container;
  onInsert: Insert;
  onMissing: () => void;
  readOnly: boolean;
  entries: PaletteEntry[];
  configuration?: FormesquissePaletteConfiguration;
}) {
  const { t } = useEditorLocalization();
  const [choice, setChoice] = useState<{ id: string; source: HTMLButtonElement }>();
  const item = entries.find(entry => entry.id === choice?.id);
  function close() {
    choice?.source.focus();
    setChoice(undefined);
  }
  function choose(id: string, source: HTMLButtonElement) {
    setChoice({ id, source });
  }
  const [query, setQuery] = useState('');
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = normalize(query.trim());
  const matches = (entry: PaletteEntry) => normalize([entry.label, entry.description, entry.id.split(':')[1]].join(' ')).includes(search);
  const remaining = new Map(entries.map((entry) => [entry.id, entry]));

  function place(item: FormesquissePaletteItem) {
    const id = item.type !== undefined ? `type:${item.type}` : `template:${item.template}`;
    const entry = remaining.get(id);
    if (!entry) return null;
    remaining.delete(id);
    const configured = { ...entry, label: item.label ?? entry.label };
    return matches(configured) ? <PaletteButton choose={choose} disabled={readOnly} key={id} {...configured} /> : null;
  }

  const categories = configuration?.categories?.map((category) => {
    const items = category.items.map((item) => {
      if (!('items' in item)) return place(item);
      const children = item.items.map(place).filter(Boolean);
      return children.length > 0 && (
        <details className="fq-palette-group" key={`group:${item.id}`} open={search ? true : undefined}>
          <summary>{item.label}</summary>
          <div className="fq-palette-subentries">{children}</div>
        </details>
      );
    }).filter(Boolean);
    return items.length > 0 && (
      <section className="fq-palette-category" key={category.id}>
        <h3>{category.label}</h3>
        <div className="fq-editor-palette">{items}</div>
      </section>
    );
  });

  const filtered = [...remaining.values()].filter(matches);
  return (
    <div className="fq-palette-layout" data-compact={configuration?.compact || undefined}>
      <input type="search" className="fq-palette-search" aria-label={t('Rechercher un type')}
        placeholder={t('Rechercher un type')} value={query} onChange={event => setQuery(event.target.value)} />
      {choice && <InsertionDialog initial={initial} containers={containers} item={readOnly ? undefined : item}
        onCancel={close} onMissing={() => { close(); onMissing(); }}
        onInsert={(entry, destination, position) => { close(); onInsert(entry, destination, position); }} />}
      {categories}
      {!filtered.length && !categories?.length && <span role="status">{t('Aucun résultat.')}</span>}
      {filtered.length > 0 && (
        <div className="fq-editor-palette">
          {filtered.map((entry) => <PaletteButton choose={choose} disabled={readOnly} key={entry.id} {...entry} />)}
        </div>
      )}
    </div>
  );
}

function InsertionDialog({ initial, containers, item, onCancel, onMissing, onInsert }: {
  initial: Container;
  containers: ContainerLocation[];
  item?: PaletteEntry;
  onCancel: () => void;
  onMissing: () => void;
  onInsert: Insert;
}) {
  const { t } = useEditorLocalization();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [containerId, setContainerId] = useState(() => getContainerId(initial));
  // Keep the following element as an anchor across independent remote edits.
  const [before, setBefore] = useState<number>();
  const destination = containers.find(location => getContainerId(location.container) === containerId);
  const fields = destination?.container.elements ?? [];
  const position = before === undefined ? fields.length : fields.findIndex(field => field.id === before);
  useLayoutEffect(() => {
    if (!destination || !item || position < 0) onMissing();
    else if (!dialog.current?.open) dialog.current?.showModal();
  }, [destination, item, position, onMissing]);
  if (!destination || !item || position < 0) return null;

  function changeContainer(id: string) {
    setContainerId(id);
    setBefore(undefined);
  }

  function cancel() {
    dialog.current?.close();
    onCancel();
  }

  return (
    <dialog ref={dialog} className="fq-delete-dialog fq-insertion-dialog" aria-labelledby={heading}
      onKeyDown={event => event.stopPropagation()} onCancel={cancel}>
      <h2 id={heading}>{t('Insérer à…')} {item.label}</h2>
      <div className="fq-editor-fields">
        <label>{t('Page de destination')}
          <select value={getContainerId(destination.page)} onChange={event => changeContainer(event.target.value)}>
            {containers.filter(location => !location.panels.length).map(({ page }, index) =>
              <option key={page.id} value={getContainerId(page)}>{index + 1} · {getPageTitle(page)}</option>)}
          </select>
        </label>
        <label>{t('Conteneur')}
          <select value={containerId} onChange={event => changeContainer(event.target.value)}>
            {containers.filter(location => location.page === destination.page).map((location, index) =>
              <option key={getContainerId(location.container)} value={getContainerId(location.container)}>
                {index + 1} · {location.panels.length ? getContainerPath(location) : t('À la racine de la page')}
              </option>)}
          </select>
        </label>
        <label>{t('Position d’insertion')}
          <select value={before ?? ''} onChange={event => setBefore(event.target.value ? Number(event.target.value) : undefined)}>
            {fields.map(({ id, definition }, index) =>
              <option key={id} value={id}>{index + 1} · {t('Avant « {0} »', getQuestionTitle(definition))}</option>)}
            <option value="">{fields.length + 1} · {t('En fin de liste')}</option>
          </select>
        </label>
      </div>
      <div className="fq-editor-actions">
        <button type="button" className="fq-editor-button" onClick={cancel}>{t('Annuler')}</button>
        <button type="button" className="fq-editor-button" onClick={() => {
          dialog.current?.close();
          onInsert(item, destination, position);
        }}>{t('Insérer')}</button>
      </div>
    </dialog>
  );
}

function PaletteButton({ id, label, description, icon, onAdd, disabled, choose }: PaletteEntry & {
  disabled: boolean;
  choose: (id: string, source: HTMLButtonElement) => void;
}) {
  const { t } = useEditorLocalization();
  const drag = useDraggable({ id, disabled, data: { paletteLabel: label } });
  return (
    <div className="fq-palette-entry">
      <button className="fq-palette-button" type="button" ref={drag.setNodeRef}
        onPointerDown={event => {
          if (event.pointerType !== 'touch' || (event.target as Element).closest('.fq-type-icon')) {
            drag.listeners?.onPointerDown(event);
          }
        }} data-dragging={drag.isDragging || undefined} onClick={() => onAdd()}>
        <span className="fq-type-icon" aria-hidden="true">{icon}</span>
        <span>
          <strong>{label}</strong>
          {description && <small>{description}</small>}
        </span>
        <span className="fq-palette-add" aria-hidden="true">+</span>
      </button>
      {!disabled && <button type="button" className="fq-palette-insert" aria-haspopup="dialog"
        aria-label={t('Insérer à… {0}', label)} onClick={event => choose(id, event.currentTarget)}>
        {t('Insérer à…')}
      </button>}
    </div>
  );
}

// Card moves keep their original targets. Palette inserts use the two halves
// of each card and prefer descendants over enclosing panel drop zones.
export const detectEditorDrop: CollisionDetection = (args) => {
  const palette = args.active.data.current?.paletteLabel !== undefined;
  const droppableContainers = args.droppableContainers.filter(({ data }) =>
    palette ? !data.current?.moveOnly : !data.current?.insertion);
  const hits = pointerWithin({ ...args, droppableContainers });
  if (!palette) return hits;

  return hits.filter(hit => !hits.some(other => other.id !== hit.id &&
    hit.data?.droppableContainer.node.current?.contains(other.data?.droppableContainer.node.current)));
};

const followPointer: Modifier = ({ transform, activatorEvent, activeNodeRect }) => {
  if (!(activatorEvent instanceof PointerEvent) || !activeNodeRect) return transform;
  return {
    ...transform,
    x: transform.x + activatorEvent.clientX - activeNodeRect.left + 12,
    y: transform.y + activatorEvent.clientY - activeNodeRect.top + 12,
  };
};

export function PalettePreview() {
  const { active } = useDndContext();
  const label = active?.data.current?.paletteLabel;
  return (
    <DragOverlay dropAnimation={null} modifiers={[followPointer]} style={{ pointerEvents: 'none' }}>
      {label && <span aria-hidden="true" className="fq-palette-preview">{label}</span>}
    </DragOverlay>
  );
}
