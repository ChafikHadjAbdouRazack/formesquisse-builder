import assert from 'node:assert/strict';
import { test } from 'vitest';
import { Model } from 'survey-core';
import {
  createConditionExpression, getAffectedConditions, getConditionQuestions, inspectQuestionConditions,
} from '../dist/question-conditions.js';

function text(name, visibleIf) {
  return { type: 'text', name, title: name, visibleIf };
}

function assertVisibility(source, operator, value, matchingAnswer, otherAnswer) {
  const visibleIf = createConditionExpression({ source, operator, value });
  assert.ok(visibleIf);
  const target = text('details', visibleIf);
  const conditions = inspectQuestionConditions([source, target]);
  assert.deepEqual(conditions.get(target).visibleIf.editable, { source, operator, value });

  const survey = new Model({ pages: [{ elements: [source] }, { elements: [target] }] });
  const question = survey.getQuestionByName(target.name);
  survey.setValue(source.name, matchingAnswer);
  assert.equal(question.isVisible, true);
  survey.setValue(source.name, otherAnswer);
  assert.equal(question.isVisible, false);
  survey.dispose();
}

test('choice conditions use a stable value across pages and label changes', () => {
  const choices = [
    { value: 'option_1', text: 'Particulier' },
    { value: 'option_2', text: 'Entreprise' },
  ];
  const source = { type: 'radiogroup', name: 'statut', choices };
  assertVisibility(source, 'equal', 'option_2', 'option_2', 'option_1');
  choices[1] = { ...choices[1], text: 'Organisation' };
  assertVisibility(source, 'equal', 'option_2', 'option_2', 'option_1');
  assertVisibility({ ...source, type: 'dropdown' }, 'equal', 'option_2', 'option_2', 'option_1');
  assertVisibility({ ...source, type: 'checkbox' }, 'contains', 'option_2', ['option_1', 'option_2'], ['option_1']);
  assert.equal(createConditionExpression({ source, operator: 'greater', value: 'option_2' }), undefined);
  assert.equal(createConditionExpression({ source, operator: 'equal', value: 'Entreprise' }), undefined);
});

test('number, date and text conditions preserve the intended value in SurveyJS', () => {
  assertVisibility({ ...text('montant'), inputType: 'number' }, 'greaterorequal', '-1.5', -1.5, -2);
  assertVisibility({ ...text('date'), inputType: 'date' }, 'lessorequal', '2027-02-28', '2027-02-28', '2027-03-01');
  assertVisibility(text('nom complet'), 'equal', 'L\'équipe "A"', 'L\'équipe "A"', 'L\'équipe B');

  const invalid = [
    [{ ...text('date'), inputType: 'date' }, '2027-02-29'],
    [{ ...text('montant'), inputType: 'number' }, 'Infinity'],
    [text('nom{technique}'), 'A'],
    [text('libelle'), '=>'],
  ];
  for (const [source, value] of invalid) {
    assert.equal(createConditionExpression({ source, operator: 'equal', value }), undefined);
  }
});

test('detects indirect dependencies and terminates when an existing expression forms a cycle', () => {
  const first = text('premiere', "{derniere} = 'oui'");
  const middle = { ...text('milieu'), requiredIf: "{premiere} = 'oui'" };
  const last = { ...text('derniere'), enableIf: "{milieu} = 'oui'" };
  const conditions = inspectQuestionConditions([first, middle, last]);
  assert.deepEqual(getConditionQuestions(last, conditions), [first, middle, last]);
});

test('reports affected expressions without confusing a literal or another question with a reference', () => {
  const source = { name: 'statut', type: 'checkbox', choices: [{ value: 'societe', text: 'Entreprise' }] };
  const direct = { ...text('activite', "{Statut} contains 'societe'"), requiredIf: "{statut} contains 'societe'" };
  const complex = text('projet', "{statut.length} > 1 or {activite} = 'oui'");
  const unrelated = text('notes', "{statut_bis} = '{statut}'");
  const conditions = inspectQuestionConditions([source, direct, complex, unrelated, text('statut_bis')]);

  assert.deepEqual(getAffectedConditions(conditions, [source]).map(({ target, property }) => [target, property]), [
    [direct, 'visibleIf'], [direct, 'requiredIf'], [complex, 'visibleIf'],
  ]);
  assert.equal(conditions.get(complex).visibleIf.editable, undefined);
  assert.equal(complex.visibleIf, "{statut.length} > 1 or {activite} = 'oui'");
  assert.deepEqual(getAffectedConditions(conditions, [source], { choiceValue: 'autre' }).map(({ target }) => target), [complex]);
  assert.deepEqual(getAffectedConditions(conditions, [source, direct], { removingQuestions: true }).map(({ target }) => target), [complex]);
});
