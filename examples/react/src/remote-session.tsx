import './coedition.css';
import { Conflicts } from './conflicts';
import { createFormesquisseCollaboration, FormesquisseBuilder, FormesquisseWriteDenied } from 'formesquisse-builder';
import type { FormesquisseRecoveryStatus, FormesquisseDocument, FormesquisseLocation, FormesquisseNavigation, FormesquisseTransport } from 'formesquisse-builder';
import { useCallback, useEffect, useRef, useState } from 'react';

const params = new URLSearchParams(location.search);
const quote = params.get('devis');
const id = quote === 'B' || quote === 'C' ? quote : 'A';
const english = params.get('lang') === 'en';
const direction = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';
const label = (fr: string, en: string) => english ? en : fr;

const author = params.get('auteur') === 'benoit' ? 'benoit' : 'aicha';
const recovery = params.get('reprise') === '1';
const toggle = new URLSearchParams(params);
toggle.set('reprise', recovery ? '0' : '1');
const url = '/api/devis/' + id;
interface Person {
  tab: number;
  author: string;
  location: FormesquisseLocation | null;
  readOnly: boolean;
}

function createClient() {
  let key = '';
  let room = '';
  let sequence = 0;
  let location: FormesquisseLocation | null = null;
  let events: EventSource;
  async function request(method: string, body?: unknown, signal?: AbortSignal, path = '') {
    const response = await fetch(url + path, {
      method, signal, credentials: 'omit', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-Demo-Session': key, 'X-Demo-Author': author, 'X-Demo-Room': room },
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
    async save(revision: number, signal: AbortSignal) {
      const result = await request('POST', {}, signal, '/saved/' + revision);
      signal.throwIfAborted();
      if (result.id !== id || result.sessionId !== room || result.revision !== revision) throw new Error();
      const query = new URLSearchParams(params);
      query.set('saved', String(revision));
      query.set('room', room);
      return { revision, href: '?' + query };
    },
    async open(signal: AbortSignal) {
      const initial = await request('GET', undefined, signal);
      signal.throwIfAborted();
      room = initial.sessionId;
      return initial;
    },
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
  const revision = params.get('saved');
  return revision === null ? <LiveSession /> : <SavedSession revision={Number(revision)} />;
}

function SavedSession({ revision }: { revision: number }) {
  const [document, setDocument] = useState<FormesquisseDocument>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(url + '/saved/' + revision, { signal: controller.signal, credentials: 'omit' })
      .then(response => response.json()).then(result => {
        controller.signal.throwIfAborted();
        if (result.id !== id || result.sessionId !== params.get('room') || result.revision !== revision) throw new Error();
        setDocument(result.document);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [revision]);
  return <div className="coedit-session" dir={direction}>
    <h1>{label('Devis ', 'Quote ') + id + label(' · Révision enregistrée ', ' · Saved revision ') + revision}</h1>
    {failed && <p role="alert">{label('Révision indisponible.', 'Revision unavailable.')}</p>}
    {document && <FormesquisseBuilder document={document} configuration={{ readOnly: true, direction,
      locale: english ? 'en' : 'fr' }} />}
  </div>;
}

function LiveSession() {
  const saving = useRef<AbortController | undefined>(undefined);
  const [saved, setSaved] = useState<{ revision: number; href: string }>();
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'failed'>('idle');
  const [client] = useState(createClient);
  const [session, setSession] = useState<ReturnType<typeof createFormesquisseCollaboration>>();
  const [state, setState] = useState<'connecting' | 'connected' | 'offline' | 'failed'>('connecting');
  const online = state === 'connecting' || state === 'connected';
  const [draft, setDraft] = useState<FormesquisseRecoveryStatus>('disabled');
  const [dirty, setDirty] = useState(false);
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
      client.open(controller.signal).then(initial => {
        if (controller.signal.aborted) return;
        const current = createFormesquisseCollaboration(initial, client.transport, undefined, recovery ? {
          get storage() { return window.sessionStorage; },
          userId: author, documentId: id, sessionId: initial.sessionId, ttlMs: 30 * 60_000,
          canResume: initial.canResume, onStatus: setDraft,
        } : undefined);
        setSession(current);
        setDraft(current.recoveryStatus);
        if (current.recoveryStatus === 'stored') {
          setSnapshot({ document: current.document, revision: current.revision });
          setDirty(current.hasPendingChanges);
          setReadOnly(false);
          setState('offline');
        }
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
        setDirty(false);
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
      saving.current?.abort();
      setSaveState('idle');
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
  const combined = new URLSearchParams(params);
  combined.set('devis', 'C');
  return <div className="coedit-session" dir={direction} lang={english ? 'en' : 'fr'}>
    <section className="coedit">
      <div className="coedit-row">
        <h1>{label('Devis', 'Quote')} {id}</h1>
        <a href={'?' + other}>{label('Ouvrir le devis', 'Open quote')} {other.get('devis')}</a>
        {id !== 'C' && <a href={'?' + combined}>{label('Devis C avec panneau', 'Quote C with a panel')}</a>}
        <span role="status">{status}
          {snapshot && ' · ' + label('Révision ', 'Revision ') + snapshot.revision}</span>
        <button onClick={() => setState(online ? 'offline' : 'connecting')}>
          {online ? label('Déconnecter', 'Disconnect') : label('Reconnecter', 'Reconnect')}
        </button>
      </div>
      <div className="coedit-row">
        <span role="status">{state === 'failed' ? label('Échec de synchronisation', 'Sync failed')
          : dirty || busy ? label('Modifications en attente', 'Changes pending')
          : state === 'connected' ? label('Synchronisé', 'Synced') : null}</span>
        {draft === 'stored' && <small>{label('Brouillon enregistré dans cet onglet (30 min)', 'Draft saved in this tab (30 min)')}</small>}
        {draft === 'empty' && <small>{label('Reprise activée', 'Recovery enabled')}</small>}
        {draft === 'disabled' && <small>{label('Sans reprise, recharger perd les modifications en attente.',
          'Without recovery, reloading loses pending changes.')}</small>}
        {draft === 'unavailable' && <small role="alert">{label('Stockage indisponible. Ne rechargez pas avant synchronisation.',
          'Storage unavailable. Sync before reloading.')}</small>}
        {draft === 'denied' && <small role="alert">{label('Reprise refusée. Rechargez après rétablissement des droits.',
          'Recovery denied. Reload once access is restored.')}</small>}
        {draft === 'expired' && <small role="alert">{label('Brouillon expiré.', 'Draft expired.')}</small>}
        {draft === 'invalid' && <small role="alert">{label('Brouillon invalide.', 'Invalid draft.')}</small>}
        {!dirty && !session?.conflicts.length && <a href={'?' + toggle}>{recovery
          ? label('Désactiver la reprise', 'Disable recovery') : label('Activer la reprise', 'Enable recovery')}</a>}
        <button disabled={!session || !snapshot || state !== 'connected' || readOnly || dirty || busy
          || session.changingHistory || !!session.conflicts.length || saveState === 'saving'}
          onClick={async () => {
            if (!snapshot || session?.hasPendingChanges) return;
            const controller = saving.current = new AbortController();
            setSaveState('saving');
            try {
              const receipt = await client.save(snapshot.revision, controller.signal);
              if (controller.signal.aborted) return;
              setSaved(receipt);
              setSaveState('idle');
            } catch {
              if (!controller.signal.aborted) setSaveState('failed');
            }
          }}>{label('Enregistrer la révision partagée', 'Save shared revision')}</button>
        <span role="status">{saveState === 'saving' ? label('Enregistrement…', 'Saving…')
          : saveState === 'failed' ? label('Échec de la sauvegarde', 'Save failed')
          : saved && !dirty && saved.revision === snapshot?.revision ? label('Enregistré', 'Saved') : null}</span>
        {saved && <a href={saved.href} target="_blank" rel="noopener">
          {label('Recharger la révision enregistrée ', 'Reload saved revision ') + saved.revision}</a>}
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
      sessionHistory={online ? session : { get structure() { return session.structure; }, canChangeHistory: () => false,
        changeHistory: async () => false }} navigationRef={navigation} onLocationChange={select}
      configuration={{ readOnly: busy || session.changingHistory || session.resolvingConflict || readOnly || state === 'connecting', tabs: ['designer'], locale: english ? 'en' : 'fr', direction }}
      onSessionEdit={(document, indices, group) => {
        session.edit(document, indices, group);
        setDirty(session.hasPendingChanges);
      }} />}
  </div>;
}
