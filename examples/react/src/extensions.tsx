import type { FormesquisseEditorOperation, FormesquisseExtensions, FormesquisseExtensionContext } from 'formesquisse-builder';
import { createContext, useContext } from 'react';

export const Journal = createContext<string[]>([]);

function JournalTab({ selection }: FormesquisseExtensionContext) {
  const events = useContext(Journal);
  return (
    <section style={{ padding: '1rem 1.5rem', color: '#183842' }}>
      <h2>Journal de l’application</h2>
      <p>Sélection actuelle · <strong>{String(selection.properties.name ?? 'Sans nom')}</strong></p>
      <p>La première page exclut les questions Oui / Non et les champs obligatoires.</p>
      <ol style={{ lineHeight: 1.8 }}>
        {events.map((event, index) => <li key={index}>{event}</li>)}
      </ol>
    </section>
  );
}

function validateFirstPage({ kind, target, property }: FormesquisseEditorOperation) {
  if (target.pageIndex !== 0 || target.kind !== 'element') return;
  if ((kind === 'add' || kind === 'move') && target.properties.type === 'boolean') {
    return 'Question Oui / Non interdite sur la première page.';
  }
  if ((property === 'isRequired' || kind === 'move') && target.properties.isRequired === true) {
    return 'Champ obligatoire interdit sur la première page.';
  }
}

export function createExtensions(log: (message: string) => void): FormesquisseExtensions {
  return {
    tabs: [{ id: 'journal', label: 'Journal', component: JournalTab }],
    actions: [{
      id: 'mark', label: 'Marquer la sélection',
      run: ({ selection }) => log('Repère · ' + String(selection.properties.name ?? 'Sans nom')),
    }],
    validate({ operations, source }) {
      for (const operation of operations) {
        const message = validateFirstPage(operation);
        if (message) return source + ' · ' + message;
      }
    },
    onChange: ({ source }) => log('Modification · ' + source),
    onSelectionChange: ({ selection }) => log('Sélection · ' + String(selection.properties.name ?? 'Sans nom')),
    onPreviewModel: (model) => log('Aperçu · ' + model.pageCount + ' page(s)'),
  };
}
