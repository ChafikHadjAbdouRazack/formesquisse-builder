import { Conflicts } from '../../../examples/react/src/conflicts';
import { RemoteSession } from '../../../examples/react/src/remote-session';
import { useReducer, useState } from 'react';
import { createFormesquisseCollaboration, FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import type { FormesquisseCollaborationOperation, FormesquisseDocument, FormesquisseTransport } from 'formesquisse-builder';

const storageKey = 'formesquisse-builder.demo.coedition.v1';
const example = {
  title: 'Demande de devis',
  pages: [{ name: 'contact', elements: [
    { type: 'text', name: 'nom', title: 'Nom complet' },
    { type: 'text', name: 'courriel', title: 'Adresse e-mail' },
  ] }],
};

function createRoom() {
  let document: FormesquisseDocument = example;
  let savedRevision: number | undefined;
  let error = '';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null) {
      document = parseFormesquisseDocument(saved);
      savedRevision = 0;
    }
  } catch {
    error = 'Impossible de charger la sauvegarde locale. L’exemple initial est affiché.';
  }

  let snapshot = { revision: 0, document };
  const accepted = new Map<string, string>();
  const transport: FormesquisseTransport = {
    async read() { return structuredClone(snapshot); },
    async commit(operation: FormesquisseCollaborationOperation) {
      const previous = accepted.get(operation.id);
      const content = JSON.stringify(operation);
      if (previous !== undefined) {
        if (previous !== content) throw new Error('Identifiant déjà utilisé.');
        return true;
      }
      if (operation.baseRevision !== snapshot.revision) return false;
      snapshot = { revision: snapshot.revision + 1, document: operation.document };
      accepted.set(operation.id, content);
      return true;
    },
  };

  const clients = ['Aïcha', 'Benoît'].map(name => ({
    name, session: createFormesquisseCollaboration(snapshot, transport),
    online: true, interrupted: false, readOnly: false, selection: 'Page 1',
  }));

  return {
    clients,
    get revision() { return snapshot.revision; },
    get savedRevision() { return savedRevision; },
    get error() { return error; },
    save() {
      try {
        localStorage.setItem(storageKey, JSON.stringify(snapshot.document));
        savedRevision = snapshot.revision;
        error = '';
      } catch {
        error = 'Échec de l’enregistrement local. Vérifiez le stockage du navigateur puis réessayez.';
      }
    },
    async sync(author: typeof clients[number]) {
      // The in-memory transport completes both reads before the next user event.
      for (const client of [author, ...clients.filter(other => other !== author)]) {
        if (!client.online) continue;
        const before = JSON.stringify(client.session.document);
        try {
          await client.session.sync();
          client.interrupted = false;
        } catch {
          client.online = false;
          client.interrupted = true;
        }
        if (before !== JSON.stringify(client.session.document)) client.selection = 'Page 1';
        client.session.takeConflicts();
      }
    },
  };
}

export function CollaborationDemo() {
  const query = new URLSearchParams(location.search);
  if (import.meta.env.MODE === 'coedition' || (location.hostname === '127.0.0.1' && query.has('devis'))) {
    return <RemoteSession />;
  }
  return <LocalSession />;
}

function LocalSession() {
  const [room] = useState(createRoom);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const [, refresh] = useReducer(value => value + 1, 0);
  const current = room.clients[active];

  function synchronize(client: typeof current) {
    if (client.online) void room.sync(client).then(refresh);
    else refresh();
  }

  return <>
    <section className="coedit" aria-label="Coédition">
      <div className="coedit-row">
        <h1>Coédition à deux</h1>
        <span role="status">Révision partagée {room.revision} · {room.savedRevision === undefined
          ? 'Aucune sauvegarde locale' : `Révision ${room.savedRevision} enregistrée dans ce navigateur`}</span>
      </div>
      <p>Mode local · Les deux auteurs partagent uniquement cette page.</p>
      <details>
        <summary>Comment essayer la coédition dans deux navigateurs ?</summary>
        <p>Dans le dépôt, lancez <code>npm run dev:coedition</code> et ouvrez « Tester la coédition ».
          Choisissez « Devis C avec panneau », puis ouvrez le lien « Ouvrir comme Benoît » dans un second profil.
          Déposez une date dans « Projet » et cherchez <code>isRequired</code> dans ses propriétés.</p>
      </details>
      <div className="coedit-clients">
        {room.clients.map((client, index) => (
          <button key={client.name} aria-pressed={active === index} onClick={() => setActive(index)}>
            <strong>{client.name}</strong> · {client.online ? 'En ligne' : 'Hors ligne'} · Rév. {client.session.revision}
            {client.readOnly && ' · Lecture seule'}
            <span>{client.online || active === index ? `Sélection · ${client.selection}` : 'Sélection indisponible'}
              {client.session.hasPendingChanges && ' · Modifications en attente'}</span>
          </button>
        ))}
      </div>
      <div className="coedit-row">
        <button onClick={() => { current.online = !current.online; synchronize(current); }}>
          {current.online ? 'Déconnecter' : 'Reconnecter'} {current.name}
        </button>
        <label><input type="checkbox" checked={current.readOnly} disabled={busy || current.session.hasPendingChanges}
          onChange={event => { current.readOnly = event.target.checked; refresh(); }} /> Lecture seule</label>
        <button disabled={!current.online || current.readOnly || current.session.hasPendingChanges}
          onClick={() => { room.save(); refresh(); }}>Enregistrer la révision partagée</button>
      </div>
      {current.interrupted && <p role="alert">Synchronisation interrompue. Reconnectez la session pour réessayer.</p>}
      {room.error && <p role="alert">{room.error}</p>}
      <Conflicts key={current.name} session={current.session} writable={current.online && !current.readOnly}
        busy={busy} setBusy={setBusy} refresh={() => synchronize(current)}
        interrupt={() => { current.interrupted = true; current.online = false; refresh(); }} />
    </section>
    {room.clients.map((client, index) => (
      <div hidden={active !== index} key={client.name}>
        <FormesquisseBuilder document={client.session.document}
          configuration={{
            readOnly: busy || client.readOnly,
            tabs: ['designer'],
            extensions: {
              onSelectionChange({ selection }) {
                client.selection = selection.kind === 'element'
                  ? String(selection.properties.name) : `Page ${selection.pageIndex + 1}`;
                refresh();
              },
            },
          }}
          onChange={document => {
            client.session.edit(document);
            synchronize(client);
          }} />
      </div>
    ))}
  </>;
}
