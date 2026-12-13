import { useRef, useState } from 'react';
import { editorTabs } from './editor-configuration.js';
import { createFormesquissePreset, paletteLabels, parseFormesquissePreset, propertyLabels } from './editor-preset.js';
import type { FormesquissePreset } from './editor-preset.js';
import { downloadJson } from './json-download.js';

const tabLabels = Object.fromEntries(editorTabs.map(tab => [tab.name, tab.label]));
const panels = { auto: 'Automatique', collapsible: 'Repliable', hidden: 'Masqué' };

export function FormesquissePresetEditor({ value, onApply }: {
  value: FormesquissePreset;
  onApply: (preset: FormesquissePreset) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<FormesquissePreset>();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  const draft = pending ?? value;
  const valid = draft.name.trim() && draft.tabs.length > 0;

  function edit(next?: FormesquissePreset, message = '') {
    revision.current++;
    setPending(next);
    setError('');
    setStatus(message);
  }

  async function load(file: File) {
    const request = ++revision.current;
    setStatus('Chargement…');
    setError('');
    try {
      const preset = parseFormesquissePreset(await file.text());
      if (request === revision.current) edit(preset, 'Préréglage chargé. Vérifiez les options avant de l’appliquer.');
    } catch {
      if (request === revision.current) {
        setError('Import impossible. Choisissez un préréglage JSON valide de version 1.');
        setStatus('');
      }
    }
  }

  function choice(key: 'locale' | 'direction' | 'palette' | 'properties' | 'designerNavigation' | 'previewNavigation',
    label: string, options: Record<string, string>) {
    return <label>{label}
      <select value={draft[key]} onChange={event => edit({ ...draft, [key]: event.target.value })}>
        {Object.entries(options).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>;
  }

  function checklist(key: 'tabs' | 'paletteTypes' | 'designerProperties', label: string, labels: Record<string, string>) {
    const selected: string[] = draft[key];
    return <fieldset>
      <legend>{label} · {selected.length}</legend>
      <div>{Object.entries(labels).map(([id, text]) => (
        <label key={id}><input type="checkbox" checked={selected.includes(id)} onChange={event =>
          edit({ ...draft, [key]: event.target.checked ? [...selected, id] : selected.filter(item => item !== id) })
        } />{text}</label>
      ))}</div>
    </fieldset>;
  }

  return <details className="fq-presets" lang="fr" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Préréglages d’interface · {value.name}</summary>
    {open && <div className="fq-preset-body">
      <div className="fq-preset-row">
        <strong>Partir d’un modèle</strong>
        <button type="button" onClick={() => edit(createFormesquissePreset())}>Auteur</button>
        <button type="button" onClick={() => edit({
          ...createFormesquissePreset('Relecteur'), readOnly: true, tabs: ['designer'],
          palette: 'hidden', designerProperties: ['title', 'description'],
        })}>Relecteur</button>
        <input type="file" hidden accept=".json,application/json" ref={input} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void load(file);
        }} />
        <button type="button" onClick={() => input.current?.click()}>Importer un préréglage</button>
      </div>
      <div className="fq-preset-fields">
        <label>Nom du préréglage<input value={draft.name} onChange={event => edit({ ...draft, name: event.target.value })} /></label>
        {choice('locale', 'Langue', { fr: 'Français', en: 'English' })}
        {choice('direction', 'Sens de lecture', { ltr: 'Gauche à droite', rtl: 'Droite à gauche' })}
        {choice('designerNavigation', 'Pages du concepteur', { buttons: 'Boutons', select: 'Sélecteur' })}
        {choice('previewNavigation', 'Pages de l’aperçu', { select: 'Sélecteur', stepper: 'Précédente et suivante', form: 'Formulaire' })}
        {choice('palette', 'Palette', panels)}
        {choice('properties', 'Propriétés', panels)}
      </div>
      <div className="fq-preset-row">
        <label><input type="checkbox" checked={draft.readOnly} onChange={() => edit({ ...draft, readOnly: !draft.readOnly })} />Lecture seule</label>
        <label><input type="checkbox" checked={draft.compact} onChange={() => edit({ ...draft, compact: !draft.compact })} />Palette compacte</label>
      </div>
      {checklist('tabs', 'Onglets', tabLabels)}
      {checklist('designerProperties', 'Propriétés du concepteur', propertyLabels)}
      <details><summary>Types de questions et panneaux · {draft.paletteTypes.length}</summary>
        {checklist('paletteTypes', 'Types disponibles', paletteLabels)}
      </details>
      {!valid && <span role="alert">Indiquez un nom et cochez au moins un onglet.</span>}
      {error && <span role="alert">{error}</span>}
      <div className="fq-preset-row">
        <button type="button" className="fq-preset-apply" disabled={!valid} onClick={() => {
          onApply(draft);
          edit(undefined, 'Préréglage appliqué.');
        }}>Appliquer le préréglage</button>
        <button type="button" disabled={!valid} onClick={() => downloadJson('interface-' + draft.name.trim() + '.json', draft)}>Exporter le préréglage</button>
        <button type="button" onClick={() => edit()}>Rétablir les réglages actifs</button>
        <span role="status">{status || (pending ? 'Modifications en attente' : '')}</span>
      </div>
    </div>}
  </details>;
}
