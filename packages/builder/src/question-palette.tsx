import { DragOverlay, pointerWithin, useDndContext, useDraggable } from '@dnd-kit/core';
import type { CollisionDetection, Modifier } from '@dnd-kit/core';
import { useState } from 'react';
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

export function QuestionPalette({ entries, configuration, readOnly }: {
  readOnly: boolean;
  entries: PaletteEntry[];
  configuration?: FormesquissePaletteConfiguration;
}) {
  const { t } = useEditorLocalization();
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
    return matches(configured) ? <PaletteButton disabled={readOnly} key={id} {...configured} /> : null;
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
      {categories}
      {!filtered.length && !categories?.length && <span role="status">{t('Aucun résultat.')}</span>}
      {filtered.length > 0 && (
        <div className="fq-editor-palette">
          {filtered.map((entry) => <PaletteButton disabled={readOnly} key={entry.id} {...entry} />)}
        </div>
      )}
    </div>
  );
}

function PaletteButton({ id, label, description, icon, onAdd, disabled }: PaletteEntry & { disabled: boolean }) {
  const drag = useDraggable({ id, disabled, data: { paletteLabel: label } });
  return (
    <button className="fq-palette-button" type="button" ref={drag.setNodeRef}
      {...drag.listeners} data-dragging={drag.isDragging || undefined} onClick={() => onAdd()}>
      <span className="fq-type-icon" aria-hidden="true">{icon}</span>
      <span>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <span className="fq-palette-add" aria-hidden="true">+</span>
    </button>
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
