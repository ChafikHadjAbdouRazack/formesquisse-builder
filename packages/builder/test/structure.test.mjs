import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createFormesquisseCollaboration } from '../dist/collaboration.js';

const text = name => ({ type: 'text', name });
const form = (...elements) => ({ pages: [{ name: 'contact', elements }] });

function pair(document = form(text('nom'), text('mail')), structure = ['p', 'a', 'b']) {
  let snapshot = { revision: 0, document, structure };
  const transport = {
    async read() { return structuredClone(snapshot); },
    async commit(operation) {
      if (operation.baseRevision !== snapshot.revision) return false;
      snapshot = { revision: snapshot.revision + 1, document: operation.document, structure: operation.structure };
      return true;
    },
  };
  const client = () => createFormesquisseCollaboration(snapshot, transport);
  const a = client(), b = client();
  return { a, b, async converge() {
    await a.sync();
    await b.sync();
    await a.sync();
    assert.deepEqual(a.document, b.document);
    assert.deepEqual(a.structure, b.structure);
    return a.document;
  } };
}

test('déplace entre pages et panneau pendant une saisie, sans exporter les identités', async () => {
  const panel = (...elements) => ({ type: 'panel', name: 'coord', elements });
  const doc = (left, right) => ({ pages: [{ name: 'p1', elements: left }, { name: 'p2', elements: [panel(...right)] }] });
  const { a, b, converge } = pair(doc([text('nom')], []), ['p1', 'a', 'p2', 'panel']);
  a.edit(doc([], [text('nom')]), [0, 2, 3, 1]);
  const edited = { ...text('nom'), description: 'Nom officiel' };
  b.edit(doc([edited], []));
  assert.deepEqual(await converge(), doc([], [edited]));
  assert.deepEqual(a.structure, ['p1', 'p2', 'panel', 'a']);
  assert.deepEqual(b.takeConflicts(), []);
});

test('ordonne deux ajouts au même endroit par identité et conserve leurs références', async () => {
  const { a, b, converge } = pair();
  for (const [session, title] of [[a, 'A'], [b, 'B']]) {
    session.edit(form(text('nom'), { ...text('question_3'), title, description: '{question_3}' }, text('mail')), [0, 1, -1, 2]);
  }
  const ids = [a.structure[2], b.structure[2]].sort();
  const result = await converge();
  assert.deepEqual(a.structure, ['p', 'a', ...ids, 'b']);
  const added = result.pages[0].elements.slice(1, 3);
  assert.deepEqual(added.map(q => q.title).sort(), ['A', 'B']);
  assert.equal(new Set(added.map(q => q.name)).size, 2);
  for (const q of added) assert.equal(q.description, '{' + q.name + '}');
});

test('copie puis renomme sans détourner les expressions et les littéraux', async () => {
  const { a, b, converge } = pair();
  const condition = "{nom} = '{nom}'";
  a.edit(form(text('nom'), text('copie'), text('mail')), [0, 1, -1, 2]);
  a.edit(form(text('client'), text('nom'), text('mail')), [0, 1, 2, 3]);
  b.edit(form(text('nom'), { ...text('mail'), visibleIf: condition }));
  assert.deepEqual(await converge(), form(text('client'), text('nom'), { ...text('mail'), visibleIf: "{client} = '{nom}'" }));
});

test('signale la suppression concurrente sans ressusciter la question', async () => {
  const { a, b, converge } = pair();
  a.edit(form(text('mail')), [0, 2]);
  b.edit(form({ ...text('nom'), title: 'B' }, { ...text('mail'), title: 'Contact' }));
  assert.deepEqual(await converge(), form({ ...text('mail'), title: 'Contact' }));
  assert.deepEqual(b.takeConflicts(), [['a']]);
});

test('refuse une table incomplète ou non bijective avant publication', () => {
  const { a } = pair();
  assert.throws(() => a.edit(a.document, [0, 1, 1]), /Identités/);
  assert.throws(() => a.edit(a.document, [0, 1]), /Identités/);
  assert.equal(a.hasPendingChanges, false);
});

test('combine deux permutations indépendantes et signale un cycle en gardant l’ordre partagé', async () => {
  const list = order => form(...[...order].map(text));
  const { a, b, converge } = pair(list('abcd'), ['p', 'a', 'b', 'c', 'd']);
  assert.throws(() => a.edit(list('bacd')), /Positions/);
  a.edit(list('bacd'), [0, 2, 1, 3, 4]);
  b.edit(list('abdc'), [0, 1, 2, 4, 3]);
  assert.deepEqual(await converge(), list('badc'));
  assert.deepEqual(b.takeConflicts(), []);
  a.edit(list('abdc'), [0, 2, 1, 3, 4]);
  b.edit(list('bdac'), [0, 1, 3, 2, 4]);
  assert.deepEqual(await converge(), list('abdc'));
  assert.deepEqual(b.takeConflicts(), [['p', 'order']]);
});

test('ne rattache pas une nouvelle expression à une autre question après suppression', async () => {
  const { a, b, converge } = pair();
  a.edit(form(text('nom'), text('mail')), [0, -1, 2]);
  b.edit(form(text('nom'), { ...text('mail'), visibleIf: '{nom} notempty' }));
  assert.deepEqual(await converge(), form(text('nom'), text('mail')));
  assert.deepEqual(b.takeConflicts(), [['structure']]);
});

test('signale une suppression pendant un déplacement dans la même page', async () => {
  const { a, b, converge } = pair();
  a.edit(form(text('mail'), text('nom')), [0, 2, 1]);
  b.edit(form(text('nom')), [0, 1]);
  assert.deepEqual(await converge(), form(text('mail'), text('nom')));
  assert.deepEqual(b.takeConflicts(), [['b', 'order']]);
});

test('préserve les destinations des déclencheurs lors du renommage', async () => {
  const { a, b, converge } = pair();
  a.edit(form(text('identite'), text('mail')), [0, 1, 2]);
  b.edit({ ...b.document, triggers: [{ type: 'skip', expression: '{mail} empty', gotoName: 'nom' }] });
  assert.deepEqual((await converge()).triggers, [{ type: 'skip', expression: '{mail} empty', gotoName: 'identite' }]);
});
