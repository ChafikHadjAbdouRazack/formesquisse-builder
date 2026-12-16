import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createFormesquisseCollaboration, FormesquisseWriteDenied } from '../dist/collaboration.js';

const text = name => ({ type: 'text', name });
const form = (...elements) => ({ pages: [{ name: 'contact', elements }] });

function pair(document = form(text('nom'), text('mail')), structure = ['p', 'a', 'b']) {
  let snapshot = { revision: 0, document, structure: structure ?? undefined };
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

test('compare les trois versions puis réapplique le seul libellé à la nouvelle position', async () => {
  const { a, b, converge } = pair();
  const name = title => ({ ...text('nom'), title });
  a.edit(form(name('A'), text('mail')));
  b.edit(form(name('B'), text('mail')));
  await converge();
  const [conflict] = b.conflicts;
  assert.deepEqual(conflict.names, ['contact', 'nom']);
  assert.deepEqual(conflict.values, [undefined, 'B', 'A']);
  conflict.proposal.document.pages.length = 0;
  assert.equal(b.conflicts[0].proposal.document.pages.length, 1);
  a.edit(form(text('mail'), { ...name('C'), description: 'Aide' }), [0, 2, 1]);
  await a.sync();
  assert.equal(await b.reapply(conflict.id, 1), 'review');
  assert.equal(b.revision, 2);
  assert.deepEqual(b.conflicts[0].values, [undefined, 'B', 'C']);
  assert.equal(await b.reapply(conflict.id, 1), 'review');
  assert.equal(await b.reapply(conflict.id, 2), 'applied');
  assert.deepEqual(await converge(), form(text('mail'), { ...name('B'), description: 'Aide' }));
  assert.deepEqual(b.conflicts, []);
  assert.equal(a.revision, 3);
  assert.equal(b.hasPendingChanges, false);
});

test('ne restaure le panneau supprimé que sur demande et conserve le reste du devis', async () => {
  const panel = title => ({ type: 'panel', name: 'coord', title, elements: [text('nom')] });
  const { a, b, converge } = pair(form(panel('Base'), text('mail')), ['p', 'panel', 'a', 'b']);
  const mail = { ...text('mail'), title: 'Partagé' };
  a.edit(form(mail), [0, 3]);
  b.edit(form(panel('Local'), text('mail')));
  assert.deepEqual(await converge(), form(mail));
  const [conflict] = b.conflicts;
  assert.equal(conflict.property, 'restore');
  assert.deepEqual(conflict.values, [panel('Base'), panel('Local'), undefined]);
  assert.equal(await b.reapply(conflict.id, 1), 'applied');
  assert.deepEqual(await converge(), form(panel('Local'), mail));
  assert.deepEqual(a.structure, ['p', 'panel', 'a', 'b']);
});

test('garder le partage écarte uniquement la proposition choisie sans écrire', async () => {
  const translated = title => ({ ...text('nom'), title: { fr: title, en: title } });
  const { a, b, converge } = pair(form(translated('Base'), text('mail')));
  a.edit(form(translated('A'), text('mail')));
  b.edit(form(translated('B'), text('mail')));
  await converge();
  const [first, second] = b.conflicts;
  b.keepShared(first.id);
  assert.equal(b.revision, 1);
  assert.equal(b.conflicts.length, 1);
  assert.equal(await b.reapply(second.id, 1), 'applied');
  assert.deepEqual((await converge()).pages[0].elements[0].title, { fr: 'A', en: 'B' });
});

test('une suppression locale écartée préserve aussi les enfants du panneau accepté', async () => {
  const panel = title => ({ type: 'paneldynamic', name: 'coord', title, templateElements: [text('nom')] });
  const { a, b, converge } = pair(form(panel('Base')), ['p', 'panel', 'a']);
  a.edit(form(panel('Partagé')));
  b.edit(form(), [0]);
  assert.deepEqual(await converge(), form(panel('Partagé')));
  const [conflict] = b.conflicts;
  assert.equal(conflict.wholeDocument, true);
  assert.equal(await b.reapply(conflict.id, 1), 'confirm');
  assert.equal(b.revision, 1);
  assert.equal(await b.reapply(conflict.id, 1, true), 'applied');
  assert.deepEqual(await converge(), form());
});

test('annule et rétablit le déplacement seul après une modification distante', async () => {
  const { a, b, converge } = pair();
  a.edit(form(text('mail'), text('nom')), [0, 2, 1]);
  await converge();
  assert.equal(b.canChangeHistory('undo'), false);
  const mail = { ...text('mail'), description: 'Professionnel' };
  b.edit(form(mail, text('nom')));
  await converge();
  assert.equal(await a.changeHistory('undo', () => false), false);
  assert.equal(a.revision, 2);
  assert.equal(await a.changeHistory('undo'), true);
  assert.deepEqual(await converge(), form(text('nom'), mail));
  assert.equal(await a.changeHistory('redo'), true);
  assert.deepEqual(await converge(), form(mail, text('nom')));
  for (const client of [a, b]) {
    assert.equal(client.revision, 4);
    assert.equal(client.hasPendingChanges, false);
  }
});

test('ne remplace pas un libellé concurrent et refuse une inversion périmée', async () => {
  const { a, b, converge } = pair();
  const doc = title => form({ ...text('nom'), title }, text('mail'));
  a.edit(doc('A'));
  await converge();
  b.edit(doc('B'));
  await b.sync();
  assert.equal(await a.changeHistory('undo'), false);
  assert.equal(await a.changeHistory('undo'), false);
  assert.deepEqual(await converge(), doc('B'));
  assert.equal(a.revision, 2);
  assert.equal(a.canChangeHistory('redo'), false);
});

test('préserve thème, règle et traduction du modèle répétable, regroupe une saisie', async () => {
  const doc = (fr, en, color) => ({ ...form({ type: 'paneldynamic', name: 'liste',
    templateElements: [{ ...text('nom'), title: { fr, en } }, { ...text('mail'), visibleIf: '{panel.nom} notempty' }] }),
    formesquisseTheme: { color } });
  const { a, b, converge } = pair(doc('Nom', 'Name', 'red'), ['p', 'panel', 'a', 'b']);
  a.edit(doc('Pr', 'Name', 'red'), undefined, 1);
  await converge();
  a.edit(doc('Prénom', 'Name', 'red'), undefined, 1);
  await converge();
  b.edit(doc('Prénom', 'First name', 'blue'));
  await converge();
  assert.equal(await a.changeHistory('undo'), true);
  assert.deepEqual(await converge(), doc('Nom', 'First name', 'blue'));
  assert.equal(a.canChangeHistory('undo'), false);
  a.edit(doc('Identité', 'First name', 'blue'));
  await converge();
  assert.equal(a.canChangeHistory('redo'), false);
});

test('un refus de droits laisse les piles intactes et une nouvelle tentative a son propre identifiant', async () => {
  let snapshot = { revision: 0, document: form(text('nom')), structure: ['p', 'a'] };
  const writes = [];
  const client = createFormesquisseCollaboration(snapshot, {
    async read() { return snapshot; },
    async commit({ id, baseRevision, document, structure }) {
      writes.push(id);
      if (writes.length === 2) throw new FormesquisseWriteDenied();
      assert.equal(baseRevision, snapshot.revision);
      snapshot = { revision: baseRevision + 1, document, structure };
      return true;
    },
  });
  client.edit(form({ ...text('nom'), title: 'Identité' }));
  await client.sync();
  assert.equal(await client.changeHistory('undo'), false);
  assert.equal(client.document.pages[0].elements[0].title, 'Identité');
  assert.equal(client.canChangeHistory('redo'), false);
  assert.equal(await client.changeHistory('undo'), true);
  assert.equal(client.revision, 2);
  assert.equal(new Set(writes).size, 3);
  assert.deepEqual(client.document, form(text('nom')));
});

for (const first of ['renommage', 'redirection']) {
  test(`fusionne les URL ajoutées en parallèle, ${first} en premier`, async () => {
    const metadata = { navigateToUrl: '/hote/{code}', url: '{code}' };
    const doc = name => form({ ...text(name), ...metadata });
    const ending = name => ({
      navigateToUrl: '/fin/{ ' + name + ' }',
      navigateToUrlOnCondition: [{ expression: `{${name}} != '{code}'`, url: '/ok/{' + name + '}', metadata }],
      completedHtml: { fr: 'Merci {' + name + '}' }, metadata,
    });
    const { a, b, converge } = pair(doc('code'), ['p', 'q']);
    const [rename, redirect] = first === 'renommage' ? [a, b] : [b, a];
    rename.edit(doc('reference'), [0, 1]);
    redirect.edit({ ...doc('code'), ...ending('code') });
    assert.deepEqual(await converge(), { ...doc('reference'), ...ending('reference') });
    assert.deepEqual(b.takeConflicts(), []);
  });

  test(`sans identités, signale le conflit entre renommage et URL, ${first} en premier`, async () => {
    const { a, b, converge } = pair(form(text('code')), null);
    const [rename, redirect] = first === 'renommage' ? [a, b] : [b, a];
    rename.edit(form(text('reference')));
    redirect.edit({ ...form(text('code')), navigateToUrl: '/fin/{code}' });
    const accepted = a.document;
    assert.deepEqual(await converge(), accepted);
    assert.equal(b.conflicts.length, 1);
    assert.equal(b.conflicts[0].wholeDocument, true);
  });
}

test('garde une destination liée à un alias et refuse de la réaffecter après suppression', async () => {
  const doc = name => form({ ...text(name), valueName: 'dossier' });
  const { a, b, converge } = pair(doc('code'), ['p', 'q']);
  a.edit(doc('reference'), [0, 1]);
  b.edit({ ...doc('code'), navigateToUrl: '/fin/{dossier}' });
  assert.deepEqual(await converge(), { ...doc('reference'), navigateToUrl: '/fin/{dossier}' });
  assert.deepEqual(b.takeConflicts(), []);
  const other = pair(doc('code'), ['p', 'q']);
  other.a.edit(doc('nouveau'), [0, -1]);
  other.b.edit({ ...other.b.document, navigateToUrl: '/suite/{dossier}' });
  assert.deepEqual(await other.converge(), doc('nouveau'));
  assert.deepEqual(other.b.takeConflicts(), [['structure']]);
});
