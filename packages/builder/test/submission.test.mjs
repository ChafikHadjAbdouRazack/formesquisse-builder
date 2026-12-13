import assert from 'node:assert/strict';
import { test } from 'vitest';
import { bindSubmission, createSurveyModel } from '../dist/survey-view.js';

function setup() {
  const model = createSurveyModel({
    navigateToUrl: 'https://example.test/merci', cookieName: 'submitted',
    elements: [{ type: 'text', name: 'nom', isRequired: true }],
    calculatedValues: [{ name: 'total', expression: '2 + 3', calculateOnComplete: true, includeIntoResult: true }],
  });
  const events = [];
  model.onNavigateToUrl.add((_, event) => {
    event.allow = false;
    events.push('redirect');
  });
  model.setCookie = () => { if (model.cookieName) events.push('cookie'); };
  model.data = { nom: 'Amina' };
  return { model, events };
}

test('attend le succès avant la redirection et conserve le résultat final malgré une mutation par l’hôte', async () => {
  const { model, events } = setup();
  const attempts = [];
  let state;
  const submit = async (answers, context) => {
    attempts.push({ answers: structuredClone(answers), id: context.submissionId });
    answers.nom = 'Modifié';
    if (attempts.length === 1) throw new Error('HTTP 503');
  };
  const dispose = bindSubmission(model, () => submit, next => { state = next; });
  model.tryComplete();
  await Promise.resolve();
  assert.deepEqual(events, []);
  assert.deepEqual(attempts[0].answers, { nom: 'Amina', total: 5 });
  const { retry } = state;
  await Promise.all([retry(), retry()]);
  assert.equal(state, 'success');
  assert.deepEqual(attempts, [attempts[0], attempts[0]]);
  assert.deepEqual(events, ['cookie', 'redirect']);
  dispose();
  model.dispose();
});

test('ignore un succès tardif après le démontage du formulaire', async () => {
  const { model, events } = setup();
  const pending = Promise.withResolvers();
  const states = [];
  const dispose = bindSubmission(model, () => () => pending.promise, state => states.push(state));
  model.tryComplete();
  dispose();
  pending.resolve();
  await pending.promise;
  assert.deepEqual(states, ['pending']);
  assert.deepEqual(events, []);
  model.dispose();
});

test('revérifie la destination avant chaque relance sans modifier la soumission', async () => {
  const { model, events } = setup();
  let state;
  let disabled = false;
  const attempts = [];
  const submit = async (answers, context) => {
    attempts.push({ answers, context });
    if (attempts.length === 1) throw new Error('HTTP 503');
  };
  const dispose = bindSubmission(model, () => submit, next => { state = next; }, 'b', () => [
    { id: 'a', label: 'API A' }, { id: 'b', label: 'API B', disabled },
  ]);
  model.tryComplete();
  await Promise.resolve();
  assert.equal(attempts[0].context.destinationId, 'b');
  disabled = true;
  await state.retry();
  assert.equal(state.unavailable, true);
  assert.equal(attempts.length, 1);
  assert.deepEqual(events, []);
  disabled = false;
  await state.retry();
  assert.deepEqual(attempts, [attempts[0], attempts[0]]);
  assert.equal(state, 'success');
  dispose();
  model.dispose();
});

test('refuse une destination inconnue, ambiguë ou invalide et un gestionnaire absent', () => {
  const a = { id: 'a', label: 'API A' };
  for (const [id, list, missing] of [['b', [a]], ['a', [a, a]], [null, [a]], ['a', [a], true]]) {
    const { model, events } = setup();
    let state;
    const dispose = bindSubmission(model, () => missing ? undefined : async () => { events.push('post'); },
      next => { state = next; }, id, () => list);
    model.tryComplete();
    assert.equal(state.unavailable, true);
    assert.deepEqual(events, []);
    dispose();
    model.dispose();
  }
});
