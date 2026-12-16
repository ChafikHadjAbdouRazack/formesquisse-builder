import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { createFormesquisseCollaboration, FormesquisseWriteDenied, purgeFormesquisseDraft } from '../dist/collaboration.js';

function room() {
  const document = JSON.parse(readFileSync(new URL('../../../docs/exemples/demande-de-devis.json', import.meta.url)));
  let current = { revision: 0, document };
  const accepted = new Map();
  const attempts = [];
  const transport = {
    async read() { return structuredClone(current); },
    async commit(operation) {
      attempts.push(operation);
      if (accepted.has(operation.id)) {
        assert.deepEqual(operation, accepted.get(operation.id));
        return true;
      }
      if (operation.baseRevision !== current.revision) return false;
      current = { revision: current.revision + 1, document: operation.document };
      accepted.set(operation.id, operation);
      return true;
    },
  };
  return {
    a: createFormesquisseCollaboration(current, transport),
    b: createFormesquisseCollaboration(current, transport),
    transport, attempts,
  };
}

function change(client, index, title) {
  const draft = client.document;
  draft.pages[0].elements[index].title = title;
  client.edit(draft);
}

test('Deux champs distincts survivent à deux envois concurrents sur la même révision', async () => {
  const { a, b, attempts } = room();
  change(a, 0, 'Identité');
  change(b, 1, 'Profil');
  await Promise.all([a.sync(), b.sync()]);
  await a.sync();
  assert.deepEqual(attempts.map(op => op.baseRevision), [0, 0, 1]);
  assert.deepEqual(a.document, b.document);
  assert.deepEqual(a.document.pages[0].elements.slice(0, 2).map(q => q.title), ['Identité', 'Profil']);
  assert.equal(a.revision, 2);
  assert.deepEqual(b.takeConflicts(), []);
});

test('Même propriété, première écriture acceptée et conservation des autres changements', async () => {
  const { a, b } = room();
  change(a, 0, 'Identité');
  change(b, 0, 'Nom');
  const draft = b.document;
  delete draft.pages[0].elements[0].isRequired;
  b.edit(draft);
  await a.sync();
  await b.sync();
  await a.sync();
  assert.deepEqual(a.document, b.document);
  assert.equal(b.document.pages[0].elements[0].title, 'Identité');
  assert.equal(b.document.pages[0].elements[0].isRequired, undefined);
  assert.deepEqual(b.takeConflicts(), [['pages', '0', 'elements', '0', 'title']]);
  assert.deepEqual(b.takeConflicts(), []);
});

test('Reconnexion après accusé perdu, sans doublon ni écrasement d’une révision plus récente', async () => {
  const { a, b, transport, attempts } = room();
  const commit = transport.commit;
  transport.commit = async op => {
    await commit(op);
    throw new Error('Déconnexion');
  };
  change(a, 0, 'Identité');
  await assert.rejects(a.sync(), /Déconnexion/);
  assert.equal(a.hasPendingChanges, true);
  transport.commit = commit;
  await b.sync();
  change(b, 0, 'Nom et prénom');
  await b.sync();
  change(a, 1, 'Profil hors ligne');
  await a.sync();
  await b.sync();
  assert.deepEqual(attempts[0], attempts[2]);
  assert.equal(b.revision, 3);
  assert.deepEqual(a.document, b.document);
  assert.equal(a.document.pages[0].elements[0].title, 'Nom et prénom');
  assert.equal(a.document.pages[0].elements[1].title, 'Profil hors ligne');
  assert.equal(a.hasPendingChanges, false);
});

test('Déplacement concurrent, la liste distante reste intacte', async () => {
  const { a, b } = room();
  const draft = a.document;
  draft.pages[0].elements.reverse();
  a.edit(draft);
  change(b, 0, 'Identité');
  await a.sync();
  await b.sync();
  assert.deepEqual(a.document, b.document);
  assert.deepEqual(b.takeConflicts(), [['pages', '0', 'elements']]);
  assert.equal(b.revision, 1);
});

test('Une saisie pendant un envoi reste dans la session et deux appels partagent le même envoi', async () => {
  const { a, transport } = room();
  const commit = transport.commit;
  transport.commit = async op => {
    change(a, 0, 'Dernière saisie');
    return commit(op);
  };
  change(a, 0, 'Première saisie');
  const first = a.sync();
  assert.equal(first, a.sync());
  await first;
  assert.equal((await transport.read()).document.pages[0].elements[0].title, 'Dernière saisie');
  assert.equal(a.revision, 2);
});

test('Document invalide ou retour en arrière, la copie locale reste intacte', async () => {
  const { a, transport } = room();
  change(a, 0, 'Identité');
  await a.sync();
  const before = a.document;
  assert.throws(() => a.edit({}));
  transport.read = async () => ({ revision: 0, document: before });
  await assert.rejects(a.sync(), /incohérente/);
  assert.deepEqual(a.document, before);
});

test('abonnement avant lecture, saut de révision pendant une lecture et doublons tardifs', async () => {
  const { a, b, transport, attempts } = room();
  let notify;
  let reads = 0;
  const read = transport.read;
  const delayed = Promise.withResolvers();
  const done = Promise.withResolvers();
  transport.subscribe = listener => {
    notify = listener;
    return () => {};
  };
  transport.read = async signal => {
    if (!signal) return read(); // auteur sans abonnement
    assert.ok(notify);
    const snapshot = await read();
    if (++reads === 1) await delayed.promise;
    return snapshot;
  };
  let updates = 0;
  const stop = a.connect(() => { updates++; done.resolve(); }, done.reject);
  change(b, 0, 'Identité');
  await b.sync();
  change(b, 1, 'Profil');
  await b.sync();
  notify(2);
  notify(2);
  delayed.resolve();
  await done.promise;
  notify(1);
  notify(2);
  assert.equal(reads, 2);
  assert.equal(updates, 1);
  assert.equal(a.revision, 2);
  assert.deepEqual(a.document, b.document);
  assert.equal(attempts.length, 2);
  assert.equal(a.hasPendingChanges, false);
  stop();
});

test('désabonnement idempotent, réponse tardive ignorée et relecture à la reconnexion', async () => {
  const { a, b, transport } = room();
  let oldNotify, oldSignal;
  let closed = 0;
  const delayed = Promise.withResolvers();
  const read = transport.read;
  transport.subscribe = notify => {
    oldNotify = notify;
    return () => { closed++; };
  };
  transport.read = signal => {
    oldSignal = signal;
    return delayed.promise;
  };
  let callbacks = 0;
  const count = () => callbacks++;
  const stop = a.connect(count, count);
  const obsolete = a.sync();
  stop();
  stop();
  assert.equal(closed, 1);
  assert.ok(oldSignal.aborted);
  transport.read = read;
  change(b, 0, 'Dernière version');
  await b.sync();
  oldNotify(9);
  delayed.resolve({ revision: 8, document: a.document });
  await assert.rejects(obsolete, { name: 'AbortError' });
  assert.equal(a.revision, 0);
  assert.equal(callbacks, 0);
  const done = Promise.withResolvers();
  const close = a.connect(done.resolve, done.reject);
  await done.promise;
  assert.equal(a.revision, 1);
  assert.deepEqual(a.document, b.document);
  close();
});

test('une annonce incohérente ferme le flux sans écraser le brouillon', async () => {
  const { a, transport } = room();
  let notify;
  let closed = false;
  transport.subscribe = listener => {
    notify = listener;
    return () => { closed = true; };
  };
  const ready = Promise.withResolvers();
  const failed = Promise.withResolvers();
  a.connect(ready.resolve, failed.resolve);
  await ready.promise;
  notify(3);
  assert.match((await failed.promise).message, /indisponible/);
  assert.ok(closed);
  assert.equal(a.revision, 0);
});

for (const order of [[0, 1], [1, 0]]) {
  test('reprise des deux clients dans l’ordre ' + order.join(' puis '), async () => {
    const { transport, attempts } = room();
    const initial = await transport.read();
    initial.document.pages[0].elements.push({
      type: 'paneldynamic', name: 'produits', templateElements: [{ type: 'text', name: 'reference' }],
    });
    const seed = createFormesquisseCollaboration(await transport.read(), transport);
    seed.edit(initial.document);
    await seed.sync();
    const listeners = new Set();
    transport.subscribe = listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
    const commit = transport.commit;
    transport.commit = async op => {
      const accepted = await commit(op);
      if (accepted) for (const notify of listeners) notify(op.baseRevision + 1);
      return accepted;
    };
    const base = await transport.read();
    const clients = order.map(() => createFormesquisseCollaboration(base, transport));
    const first = clients[0].document;
    first.title = { default: 'Devis', en: 'Quote' };
    first.formesquisseTheme = { themeName: 'default' };
    clients[0].edit(first);
    const second = clients[1].document;
    second.pages[0].elements.at(-1).templateElements[0].visibleIf = '{panelIndex} > 0';
    clients[1].edit(second);
    const complete = Promise.withResolvers();
    const ready = Promise.withResolvers();
    function connect(index) {
      return clients[index].connect(() => {
        ready.resolve();
        if (clients.every(client => client.revision === 3)) complete.resolve();
      }, error => { ready.reject(error); complete.reject(error); });
    }
    const stopFirst = connect(order[0]);
    await ready.promise;
    const stopSecond = connect(order[1]);
    await complete.promise;
    stopFirst();
    stopSecond();
    assert.equal(listeners.size, 0);
    assert.equal(attempts.length, 3);
    const expected = { ...second, title: first.title, formesquisseTheme: first.formesquisseTheme };
    for (const client of clients) {
      assert.equal(client.revision, 3);
      assert.deepEqual(client.document, expected);
      assert.equal(client.hasPendingChanges, false);
      assert.deepEqual(client.takeConflicts(), []);
    }
  });
}

test('coupure pendant une écriture automatique, même opération à la reprise', async () => {
  const { a, transport, attempts } = room();
  const commit = transport.commit;
  const ready = Promise.withResolvers();
  const sent = Promise.withResolvers();
  const ack = Promise.withResolvers();
  transport.commit = async (operation, signal) => {
    await commit(operation);
    sent.resolve(signal);
    return ack.promise;
  };
  const stop = a.connect(ready.resolve, ready.reject);
  await ready.promise;
  change(a, 0, 'Identité');
  const signal = await sent.promise;
  stop();
  assert.ok(signal.aborted);
  assert.equal(a.hasPendingChanges, true);
  transport.commit = commit;
  const done = Promise.withResolvers();
  const close = a.connect(done.resolve, done.reject);
  await done.promise;
  ack.resolve(true);
  await ack.promise;
  assert.equal(a.revision, 1);
  assert.equal(a.hasPendingChanges, false);
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.deepEqual(a.document, (await transport.read()).document);
  close();
});

test('Un refus conserve la dernière saisie sans la publier lors des synchronisations suivantes', async () => {
  const { a, b, transport, attempts } = room();
  const commit = transport.commit;
  transport.commit = async () => {
    change(b, 0, 'Dernière frappe');
    throw new FormesquisseWriteDenied();
  };
  change(b, 0, 'En cours');
  await b.sync();
  assert.equal(b.hasPendingChanges, false);
  assert.deepEqual(b.document, a.document);
  transport.commit = commit;
  change(a, 1, 'Nouvelle version');
  await a.sync();
  await b.sync();
  assert.equal(attempts.length, 1);
  assert.deepEqual(b.document, a.document);
  assert.equal(b.takeRefusedDraft().pages[0].elements[0].title, 'Dernière frappe');
  assert.equal(b.takeRefusedDraft(), undefined);
});

test('un changement entre lecture et écriture impose une nouvelle décision, même après retrait des droits', async () => {
  const { a, b, transport, attempts } = room();
  change(a, 0, 'A');
  change(b, 0, 'B');
  await a.sync();
  await b.sync();
  const [{ id }] = b.conflicts;
  const commit = transport.commit;
  transport.commit = async op => {
    transport.commit = commit;
    change(a, 0, 'C');
    await a.sync();
    return commit(op);
  };
  assert.equal(await b.reapply(id, 1), 'review');
  assert.equal(attempts.length, 3);
  assert.equal(b.conflicts[0].values[2], 'C');
  transport.commit = async () => { throw new FormesquisseWriteDenied(); };
  assert.equal(await b.reapply(id, 2), 'denied');
  assert.equal(b.takeRefusedDraft().pages[0].elements[0].title, 'B');
  assert.equal(b.conflicts[0].values[1], 'B');
  assert.deepEqual(a.document, b.document);
  assert.equal(b.hasPendingChanges, false);
});

function recoveryRoom() {
  const { transport, b, attempts } = room();
  const data = new Map();
  const options = {
    userId: 'a', documentId: 'A', sessionId: 'room', ttlMs: 60000, canResume: true,
    storage: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: key => data.delete(key),
    },
  };
  const open = async overrides => createFormesquisseCollaboration(await transport.read(), transport,
    undefined, { ...options, ...overrides });
  return { open, transport, b, attempts, data, options };
}

test('Reprise isolée, fusion distante et purge après synchronisation', async () => {
  const { open, b, data } = recoveryRoom();
  const a = await open();
  change(a, 0, 'Local');
  assert.equal(a.recoveryStatus, 'stored');
  for (const key of ['userId', 'documentId', 'sessionId']) {
    assert.deepEqual((await open({ [key]: 'other' })).document, b.document);
  }
  change(b, 1, 'Distant');
  await b.sync();
  const restored = await open();
  assert.deepEqual(restored.document, a.document);
  await restored.sync();
  assert.equal(restored.document.pages[0].elements[0].title, 'Local');
  assert.equal(restored.document.pages[0].elements[1].title, 'Distant');
  assert.equal(data.size, 0);
});

test('Accusé perdu puis nouvelle frappe, reprise exacte avant la proposition suivante', async () => {
  const { open, transport, attempts, data } = recoveryRoom();
  const a = await open();
  const commit = transport.commit;
  transport.commit = async operation => {
    await commit(operation);
    change(a, 1, 'Pendant l’envoi');
    throw new Error('coupure');
  };
  change(a, 0, 'Premier');
  await assert.rejects(a.sync(), /coupure/);
  transport.commit = commit;
  const restored = await open();
  await restored.sync();
  assert.deepEqual(attempts[1], attempts[0]);
  assert.equal(restored.revision, 2);
  assert.deepEqual(restored.document, a.document);
  assert.equal(data.size, 0);
});

test('Refus, expiration, corruption et purge explicite ne rejouent rien', async () => {
  const { open, attempts, data, options } = recoveryRoom();
  const a = await open();
  for (const reason of ['expired', 'invalid', 'denied', 'empty']) {
    change(a, 0, reason);
    const [key, value] = [...data][0];
    if (reason === 'expired') data.set(key, JSON.stringify({ ...JSON.parse(value), expires: 0 }));
    if (reason === 'invalid') data.set(key, '{');
    if (reason === 'empty') purgeFormesquisseDraft(options);
    const restored = await open({ canResume: reason !== 'denied' });
    assert.equal(restored.recoveryStatus, reason);
    assert.equal(restored.hasPendingChanges, false);
    await restored.sync();
    assert.equal(data.size, 0);
  }
  assert.equal(attempts.length, 0);
});

test('Quota épuisé, ancienne copie retirée et édition en mémoire conservée', async () => {
  const { open, options, data } = recoveryRoom();
  const a = await open();
  change(a, 0, 'Premier');
  options.storage.setItem = () => { throw new Error('quota'); };
  change(a, 0, 'Dernier');
  assert.equal(a.recoveryStatus, 'unavailable');
  assert.equal(data.size, 0);
  await a.sync();
  assert.equal((await open()).document.pages[0].elements[0].title, 'Dernier');
});

test('Une proposition en conflit reste récupérable au rechargement jusqu’au choix explicite', async () => {
  const { open, b, data } = recoveryRoom();
  change(await open(), 0, 'Local');
  change(b, 0, 'Distant');
  await b.sync();
  const restored = await open();
  await restored.sync();
  const review = await open();
  assert.equal(review.conflicts.length, 1);
  assert.deepEqual(review.conflicts, restored.conflicts);
  review.keepShared(review.conflicts[0].id);
  assert.equal(data.size, 0);
});

test('Après retrait des droits, le refus définitif purge l’opération incertaine', async () => {
  const { open, transport, data, b } = recoveryRoom();
  const a = await open();
  change(a, 0, 'Non autorisé');
  transport.commit = async () => { throw new Error('coupure'); };
  await assert.rejects(a.sync(), /coupure/);
  const restored = await open();
  transport.commit = async () => { throw new FormesquisseWriteDenied(); };
  await restored.sync();
  assert.equal(restored.recoveryStatus, 'denied');
  assert.deepEqual(restored.document, b.document);
  assert.equal(data.size, 0);
  assert.equal(restored.hasPendingChanges, false);
});

test('Un arbitrage accepté sans accusé se termine au rechargement sans seconde écriture', async () => {
  const { open, transport, b, data } = recoveryRoom();
  const a = await open();
  change(a, 0, 'Local');
  change(b, 0, 'Distant');
  await b.sync();
  await a.sync();
  const commit = transport.commit;
  transport.commit = async operation => {
    await commit(operation);
    throw new Error('coupure');
  };
  await assert.rejects(a.reapply(a.conflicts[0].id, 1), /coupure/);
  transport.commit = commit;
  const restored = await open();
  assert.equal(restored.resolvingConflict, true);
  await restored.sync();
  assert.equal(restored.revision, 2);
  assert.equal(restored.conflicts.length, 0);
  assert.equal(data.size, 0);
});
