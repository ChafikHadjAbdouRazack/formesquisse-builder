import type { FormesquissePaletteConfiguration, FormesquissePaletteItem } from './editor-configuration.js';

export interface PaletteEntry {
  id: string;
  label: string;
  description?: string;
  icon: string;
  onAdd: () => void;
}

export function QuestionPalette({ entries, configuration }: {
  entries: PaletteEntry[];
  configuration?: FormesquissePaletteConfiguration;
}) {
  const remaining = new Map(entries.map((entry) => [entry.id, entry]));

  function place(item: FormesquissePaletteItem) {
    const id = item.type !== undefined ? `type:${item.type}` : `template:${item.template}`;
    const entry = remaining.get(id);
    if (!entry) return null;
    remaining.delete(id);
    return <PaletteButton key={id} {...entry} label={item.label ?? entry.label} />;
  }

  const categories = configuration?.categories?.map((category) => {
    const items = category.items.map((item) => {
      if (!('items' in item)) return place(item);
      const children = item.items.map(place).filter(Boolean);
      return children.length > 0 && (
        <details className="fq-palette-group" key={`group:${item.id}`}>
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

  return (
    <div className="fq-palette-layout" data-compact={configuration?.compact || undefined}>
      {categories}
      {remaining.size > 0 && (
        <div className="fq-editor-palette">
          {[...remaining.values()].map((entry) => <PaletteButton key={entry.id} {...entry} />)}
        </div>
      )}
    </div>
  );
}

function PaletteButton({ label, description, icon, onAdd }: PaletteEntry) {
  return (
    <button className="fq-palette-button" type="button" onClick={onAdd}>
      <span className="fq-type-icon" aria-hidden="true">{icon}</span>
      <span>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <span className="fq-palette-add" aria-hidden="true">+</span>
    </button>
  );
}
