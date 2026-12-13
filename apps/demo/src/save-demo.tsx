import { FormesquisseBuilder } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseSaveContext } from 'formesquisse-builder';
import { useState } from 'react';
import contact from './contact-survey.json';

const prefix = 'formesquisse.demo.save.';

function load() {
  const document = JSON.parse(localStorage.getItem(prefix + 'document') ?? 'null') ?? contact;
  const theme = localStorage.getItem(prefix + 'theme');
  return theme ? { ...document, formesquisseTheme: JSON.parse(theme) } : document;
}

export function SaveDemo() {
  const [draft, setDraft] = useState<FormesquisseDocument>(load);
  const [automatic, setAutomatic] = useState(false);
  const [fail, setFail] = useState(false);
  const [slow, setSlow] = useState(false);
  const [events, setEvents] = useState<string[]>([]);

  function log(message: string) {
    setEvents(list => [message, ...list.slice(0, 3)]);
  }

  async function write(value: unknown, { target, revision, signal }: FormesquisseSaveContext) {
    const label = (target === 'theme' ? 'Thème' : 'Brouillon') + ' n°' + revision;
    setFail(false);
    setSlow(false);
    await new Promise(resolve => setTimeout(resolve, slow ? 5000 : 150));
    if (signal.aborted) log(label + ' obsolète');
    if (fail) throw new Error('Échec simulé');
    if (signal.aborted) return;
    if (value === undefined) localStorage.removeItem(prefix + target);
    else localStorage.setItem(prefix + target, JSON.stringify(value));
    log(label + ' enregistré');
  }

  return (
    <>
      <fieldset className="demo-editor-preferences">
        <legend>Sauvegarde locale de test</legend>
        <div>
          <label><input type="checkbox" checked={automatic} onChange={e => setAutomatic(e.target.checked)} /> Automatique (600 ms)</label>
          <label><input type="checkbox" checked={fail} onChange={e => setFail(e.target.checked)} /> Faire échouer le prochain envoi</label>
          <label><input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} /> Retarder la prochaine réponse de 5 s</label>
        </div>
        <output>{events.join(' · ')}</output>
      </fieldset>
      <FormesquisseBuilder document={draft} onChange={setDraft} persistence={{
        saveDocument: write, saveTheme: write, autoSaveDelay: automatic ? 600 : undefined,
        onError: (_, { target }) => log(target === 'theme' ? 'Échec du thème' : 'Échec du brouillon'),
      }} />
    </>
  );
}
