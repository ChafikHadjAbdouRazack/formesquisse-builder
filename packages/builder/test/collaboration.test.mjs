import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { createFormesquisseCollaboration } from '../dist/collaboration.js';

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
