import { Conflicts } from './conflicts';
import { createFormesquisseCollaboration, FormesquisseBuilder, FormesquisseWriteDenied } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseLocation, FormesquisseNavigation, FormesquisseTransport } from 'formesquisse-builder';
import { useCallback, useEffect, useRef, useState } from 'react';

const params = new URLSearchParams(location.search);
const id = params.get('devis') === 'B' ? 'B' : 'A';
const english = params.get('lang') === 'en';
const direction = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';
const label = (fr: string, en: string) => english ? en : fr;

const author = params.get('auteur') === 'benoit' ? 'benoit' : 'aicha';
const url = '/api/devis/' + id;
interface Person {
  tab: number;
  author: string;
  location: FormesquisseLocation | null;
  readOnly: boolean;
}

function createClient() {
  let key = '';
  let sequence = 0;
  let location: FormesquisseLocation | null = null;
  let events: EventSource;
  async function request(method: string, body?: unknown, signal?: AbortSignal) {
    const response = await fetch(url, {
      method, signal, credentials: 'omit', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-Demo-Session': key },
    });
    if (response.status === 403 && method === 'POST') throw new FormesquisseWriteDenied();
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }
  const transport: FormesquisseTransport = {
    read: signal => request('GET', undefined, signal),
    commit: (operation, signal) => request('POST', operation, signal),
    subscribe(notify) {
      events.onmessage = event => notify(Number(event.data));
      return () => { events.onmessage = null; };
    },
  };
  return {
    transport,
    attach(stream: EventSource, sessionKey: string) {
      events = stream;
      key = sessionKey;
    },
    select(next: FormesquisseLocation | null) { location = next; },
    heartbeat: (signal: AbortSignal) => request('PUT', { location, sequence: ++sequence }, signal),
    lock: (locked: boolean) => request('PATCH', { locked }),
  };
}

export function RemoteSession() {
  const [client] = useState(createClient);
  const [session, setSession] = useState<ReturnType<typeof createFormesquisseCollaboration>>();
  const [state, setState] = useState<'connecting' | 'connected' | 'offline' | 'failed'>('connecting');
  const online = state === 'connecting' || state === 'connected';
  const [busy, setBusy] = useState(false);
  const [snapshot, setSnapshot] = useState<{ document: FormesquisseDocument; revision: number; refused?: string }>();
  const [people, setPeople] = useState<Person[]>([]);
  const [readOnly, setReadOnly] = useState(true);
  const [tab, setTab] = useState<number>();
  const [unavailable, setUnavailable] = useState(false);
  const navigation = useRef<FormesquisseNavigation>(null);
  const send = useRef<(() => void) | undefined>(undefined);
  const select = useCallback((location: FormesquisseLocation | null) => {
    client.select(location);
    send.current?.();
  }, [client]);

  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    function interrupt() {
      if (!controller.signal.aborted) setState('failed');
    }
    if (!session) {
      client.transport.read(controller.signal).then(initial => {
        if (!controller.signal.aborted) setSession(createFormesquisseCollaboration(initial, client.transport));
      }).catch(interrupt);
      return () => controller.abort();
    }
    const events = new EventSource(url + '/events/' + author);
    let disconnect: (() => void) | undefined;
    let timer: number | undefined;
    events.onerror = interrupt;
    let ownTab: number;
    events.addEventListener('presence', event => {
      const list: Person[] = JSON.parse(event.data);
      setPeople(list);
      setReadOnly(list.find(person => person.tab === ownTab)?.readOnly ?? true);
    });
    events.addEventListener('ready', event => {
      const { key, tab } = JSON.parse(event.data);
      client.attach(events, key);
      ownTab = tab;
      setTab(tab);
      send.current = () => { client.heartbeat(controller.signal).catch(interrupt); };
      send.current();
      timer = window.setInterval(send.current, 2000);
      disconnect = session.connect(() => {
        setState('connected');
        session.takeConflicts();
        const refused = JSON.stringify(session.takeRefusedDraft(), null, 2);
        const { revision, document } = session;
        setSnapshot(previous => ({
          document, revision, refused: refused ?? previous?.refused,
        }));
      }, interrupt);
    });
    return () => {
      controller.abort();
      window.clearInterval(timer);
      send.current = undefined;
      events.close();
      disconnect?.();
      setPeople([]);
    };
  }, [online, session, client]);

  const self = people.find(person => person.tab === tab);
  const benoit = people.find(person => person.author === 'benoit');
  const invite = new URLSearchParams(params);
  invite.set('auteur', author === 'aicha' ? 'benoit' : 'aicha');
  const status = !online ? label('Hors ligne', 'Offline')
    : state === 'connected' ? label('Connecté', 'Connected') : label('Connexion…', 'Connecting…');
  const other = new URLSearchParams(params);
  other.set('devis', id === 'A' ? 'B' : 'A');
  return <div dir={direction} lang={english ? 'en' : 'fr'}>
    <section className="coedit">
      <div className="coedit-row">
        <h1>{label('Devis', 'Quote')} {id}</h1>
        <a href={'?' + other}>{label('Ouvrir le devis', 'Open quote')} {other.get('devis')}</a>
        <span role="status">{status}
          {snapshot && ' · ' + label('Révision ', 'Revision ') + snapshot.revision}</span>
        <button onClick={() => setState(online ? 'offline' : 'connecting')}>
          {online ? label('Déconnecter', 'Disconnect') : label('Reconnecter', 'Reconnect')}
        </button>
      </div>
      <div className="coedit-clients">
        {people.map(person => <div key={person.tab} className="coedit-person">
          <strong>{person.author === 'aicha' ? 'Aïcha' : 'Benoît'}
            {person === self && label(' (vous)', ' (you)')}</strong>
          {' · ' + label('Onglet ', 'Tab ') + person.tab + ' · '}
          {person.readOnly ? label('Lecture seule', 'Read only') : label('Édition', 'Editor')}
          <div>{person.location ? [person.location.page, ...person.location.path].join(' › ')
            : label('Sélection indisponible', 'Selection unavailable')}</div>
          {person !== self && person.location && <button onClick={() => {
            setUnavailable(!navigation.current?.join(person.location!));
          }}>{label('Rejoindre', 'Join')} {person.location.path.at(-1) ?? person.location.page}</button>}
        </div>)}
      </div>
      <div className="coedit-row">
        <a href={'?' + invite} target="_blank" rel="noopener">
          {label('Ouvrir comme ', 'Open as ')}{author === 'aicha' ? 'Benoît' : 'Aïcha'}
        </a>
        {author === 'aicha' && benoit && <label><input type="checkbox" checked={benoit.readOnly}
          onChange={event => client.lock(event.target.checked).catch(() => setState('failed'))} />
          {label('Benoît en lecture seule', 'Read only for Benoît')}</label>}
        <small>{label('Simulation locale · devis effacés au redémarrage', 'Local simulation · restart clears quotes')}</small>
      </div>
      {unavailable && <p role="alert">{label('Sélection indisponible', 'Selection unavailable')}</p>}
      {snapshot?.refused && <details open>
        <summary role="alert">{label('Écriture refusée. Copiez votre brouillon avant de quitter.',
          'Write denied. Copy your draft before leaving.')}</summary>
        <textarea readOnly aria-label={label('Brouillon refusé', 'Rejected draft')} value={snapshot.refused} />
      </details>}
      {state === 'failed' && <p role="alert">{label('Connexion interrompue. Vérifiez le service local puis reconnectez-vous.',
        'Connection lost. Check the local service and reconnect.')}</p>}
      {session && <Conflicts session={session} writable={state === 'connected' && !readOnly} english={english}
        busy={busy} setBusy={setBusy} refresh={() => setSnapshot(previous => previous && { ...previous,
          revision: session.revision, document: session.document })} interrupt={() => setState('failed')} />}
    </section>
    {session && snapshot && <FormesquisseBuilder document={snapshot.document} preserveSelection
      navigationRef={navigation} onLocationChange={select}
      configuration={{ readOnly: busy || readOnly || state === 'connecting', tabs: ['designer'], locale: english ? 'en' : 'fr', direction }}
      onSessionEdit={session.edit} />}
  </div>;
}
