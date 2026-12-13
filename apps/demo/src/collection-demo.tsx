import { useEffect, useRef, useState } from 'react';
import { FormesquisseBuilder } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseSubmitHandler } from 'formesquisse-builder';

const storageKey = 'formesquisse-builder.demo.api-b-disabled';

function isDisabled() {
  try {
    return localStorage.getItem(storageKey) === 'true';
  } catch {
    return false;
  }
}

function demoDestinations(disabled = isDisabled()) {
  return [{ id: 'api-a', label: 'API A' }, { id: 'api-b', label: 'API B', disabled }];
}

function useDisabled() {
  const [disabled, setDisabled] = useState(isDisabled);
  useEffect(() => {
    function sync() { setDisabled(isDisabled()); }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return [disabled, setDisabled] as const;
}

export function useDemoDestinations() {
  const [disabled, setDisabled] = useDisabled();
  const [error, setError] = useState(false);
  const controls = (
    <details className="demo-editor-preferences">
      <summary>Collecte de test</summary>
      <div>
        <label>
          <input type="checkbox" checked={disabled} onChange={event => {
            try {
              localStorage.setItem(storageKey, String(event.target.checked));
              setDisabled(event.target.checked);
              setError(false);
            } catch {
              setError(true);
            }
          }} />
          Désactiver API B
        </label>
        {error && <p role="alert">Impossible de mémoriser ce réglage dans ce navigateur.</p>}
      </div>
    </details>
  );
  return { destinations: demoDestinations(disabled), controls };
}

const endpoints = new Map([['api-a', '/api/collecte/a'], ['api-b', '/api/collecte/b']]);
const staticDemo = import.meta.env.BASE_URL === '/formesquisse-builder/demo/';

export function PublicDemo({ schema }: { schema: FormesquisseDocument }) {
  const [disabled] = useDisabled();
  const failure = useRef<HTMLInputElement>(null);
  const [receipt, setReceipt] = useState('');
  if (schema.formesquisseDestinationId === undefined) return <FormesquisseBuilder schema={schema} />;

  const submit: FormesquisseSubmitHandler = async (answers, { destinationId, submissionId }) => {
    const destination = demoDestinations().find(item => item.id === destinationId && !item.disabled);
    const url = destination && endpoints.get(destination.id);
    if (!destination || !url) throw new Error('Destination indisponible');
    const fail = failure.current?.checked;
    // GitHub Pages is static. Keep the simulation in the browser there.
    const response = staticDemo ? new Response(null, { status: fail ? 503 : 204 }) : await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionId, 'X-Demo-Failure': fail ? '1' : '0' },
      body: JSON.stringify(answers),
    });
    if (!response.ok) throw new Error('Échec de la collecte');
    setReceipt(destination.label);
  };

  return (
    <>
      <p>Collecte de test sans stockage{staticDemo ? ' simulée dans ce navigateur' : ''}. Utilisez des données fictives.</p>
      {receipt ? <p role="status">Réponse de test reçue par {receipt}.</p> : (
        <label><input type="checkbox" ref={failure} /> Simuler une erreur HTTP 503</label>
      )}
      <FormesquisseBuilder schema={schema} destinations={demoDestinations(disabled)} onSubmit={submit} />
    </>
  );
}
