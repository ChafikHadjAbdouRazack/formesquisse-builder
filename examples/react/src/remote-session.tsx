import { createFormesquisseCollaboration, FormesquisseBuilder } from 'formesquisse-builder';
import type { FormesquisseTransport } from 'formesquisse-builder';
import { useEffect, useState } from 'react';

function transportFor(id: string): FormesquisseTransport {
  const url = '/api/devis/' + encodeURIComponent(id);
  async function request(options: RequestInit) {
    const response = await fetch(url, { ...options, credentials: 'omit' });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }
  return {
    read: signal => request({ signal }),
    commit: (operation, signal) => request({
      method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(operation),
    }),
    subscribe(notify, onError) {
      const events = new EventSource(url + '/events');
      events.onmessage = event => notify(Number(event.data));
      events.onerror = onError;
      return () => events.close();
    },
  };
}

const params = new URLSearchParams(location.search);
const id = params.get('devis') === 'B' ? 'B' : 'A';
const english = params.get('lang') === 'en';
const direction = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';
const label = (fr: string, en: string) => english ? en : fr;

export function RemoteSession() {
  const [session, setSession] = useState<ReturnType<typeof createFormesquisseCollaboration>>();
  const [state, setState] = useState<'connecting' | 'connected' | 'offline' | 'failed'>('connecting');
  const online = state === 'connecting' || state === 'connected';
  const [snapshot, setSnapshot] = useState<{ revision: number; conflicts: string[] }>();

  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    function interrupt() {
      if (controller.signal.aborted) return;
      setState('failed');
    }
    if (!session) {
      const transport = transportFor(id);
      transport.read(controller.signal).then(initial => {
        if (!controller.signal.aborted) setSession(createFormesquisseCollaboration(initial, transport));
      }).catch(interrupt);
      return () => controller.abort();
    }
    const disconnect = session.connect(() => {
      setState('connected');
      const conflicts = session.takeConflicts().map(path => path.join('.'));
      setSnapshot(previous => ({
        revision: session.revision, conflicts: [...(previous?.conflicts ?? []), ...conflicts],
      }));
    }, interrupt);
    return () => {
      controller.abort();
      disconnect();
    };
  }, [online, session]);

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
      <p>{label('Ouvrez cette adresse dans un autre navigateur. Le service local perd les devis au redémarrage.',
        'Open this address in another browser. Restarting the local service clears all quotes.')}</p>
      {state === 'failed' && <p role="alert">{label('Connexion interrompue. Vérifiez le service local puis reconnectez-vous.',
        'Connection lost. Check the local service and reconnect.')}</p>}
      {!!snapshot?.conflicts.length && <p role="alert">
        {label('Version partagée conservée pour ', 'Shared version kept for ') + snapshot.conflicts.join(', ')}
      </p>}
    </section>
    {session && snapshot && <FormesquisseBuilder document={session.document} preserveSelection
      configuration={{ tabs: ['designer'], locale: english ? 'en' : 'fr', direction }}
      onChange={session.edit} />}
  </div>;
}
