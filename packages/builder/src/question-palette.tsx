import { useDraggable } from '@dnd-kit/core';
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
  const drag = useDraggable({ id, disabled });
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
