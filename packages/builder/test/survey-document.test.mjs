import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { Model } from 'survey-core';
import 'survey-core/i18n/french';
import { inspectQuestionConditions } from '../dist/question-conditions.js';
import { describeSurveyDocument, parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { getAffectedPreservedExpressions, inspectPreservedExpressions } from '../dist/survey-expressions.js';

function example(name) {
  return readFileSync(new URL(`../../../docs/exemples/${name}.json`, import.meta.url), 'utf8');
}

test.each([
  'formulaire-simple',
  'demande-de-devis',
  'proprietes-supplementaires',
  'questions-a-la-racine',
  'inscription-atelier',
  'demande-de-rappel',
])('exports %s without losing any SurveyJS properties', (name) => {
  const json = example(name);
  const exported = JSON.stringify(toSurveySchema(parseSurveyDocument(`\uFEFF${json}`)));
  assert.deepEqual(JSON.parse(exported), JSON.parse(json));
});

test('renders localized choices from the questions alias and preserves an unregistered element', () => {
  const draft = parseSurveyDocument(example('questions-a-la-racine'));
  assert.deepEqual(describeSurveyDocument(draft), { pages: 1, elements: 2, readOnly: 1 });

  const survey = new Model(toSurveySchema(draft));
  assert.deepEqual(survey.getAllQuestions().map(({ name }) => name), ['canaux']);
  const channels = survey.getQuestionByName('canaux');
  assert.equal(channels.title, 'Canaux souhaités');
  assert.deepEqual(channels.visibleChoices.map(({ value, text }) => [value, text]), [[1, 'Courriel'], [2, 'SMS']]);
  survey.dispose();
});

test('editing a label preserves the custom settings, opaque elements and complex expressions', () => {
  const json = example('proprietes-supplementaires');
  const draft = parseSurveyDocument(json);
  assert.deepEqual(describeSurveyDocument(draft), { pages: 2, elements: 4, readOnly: 1 });

  const question = draft.pages[0].elements[0];
  question.definition = { ...question.definition, title: 'Votre nom complet' };

  const expected = JSON.parse(json);
  expected.pages[0].elements[0].title = 'Votre nom complet';
  const exported = JSON.stringify(toSurveySchema(draft));
  assert.deepEqual(toSurveySchema(parseSurveyDocument(exported)), expected);
});

test('reports malformed JSON, invalid structures and duplicate names across pages and panels', () => {
  assert.throws(() => parseSurveyDocument('{'), { kind: 'syntax', message: /JSON invalide/ });
  assert.throws(() => parseSurveyDocument('[]'), { kind: 'structure', message: /objet JSON SurveyJS/ });
  assert.throws(() => parseSurveyDocument('{"title":"Titre"}'), /liste « pages » ou/);
  assert.throws(() => parseSurveyDocument('{"pages":[]}'), /au moins une page/);
  assert.throws(() => parseSurveyDocument('{"pages":[null]}'), /page 1 doit être un objet/);
  assert.throws(() => parseSurveyDocument('{"elements":{}}'), /liste d’éléments/);
  assert.throws(() => parseSurveyDocument('{"elements":[{"name":"missing-type"}]}'), /élément 1.+type SurveyJS/);
  assert.throws(() => parseSurveyDocument(JSON.stringify({
    pages: [{ elements: [{ type: 'panel', elements: [{ type: 'text', name: 'Nom' }] }] },
      { elements: [{ type: 'text', name: 'nom' }] }],
  })), /« nom » est utilisé plusieurs fois/);
});

test('keeps the questions alias and missing page elements on export', () => {
  const json = { title: 'Questionnaire', pages: [{ questions: [{ type: 'text', name: 'nom' }] }, { name: 'vide' }] };
  assert.deepEqual(toSurveySchema(parseSurveyDocument(JSON.stringify(json))), json);
});

test('starts generating imported option values after the existing ones', () => {
  const json = { elements: [{ type: 'dropdown', name: 'statut', choices: [1, 'option_4', { value: 'option_8' }] }] };
  const draft = parseSurveyDocument(JSON.stringify(json));
  assert.equal(draft.pages[0].elements[0].nextChoiceNumber, 9);
});

test('keeps the required field and both branches of the cross-page condition after reimport', () => {
  const draft = parseSurveyDocument(example('demande-de-devis'));
  const imported = parseSurveyDocument(JSON.stringify(toSurveySchema(draft)));
  const survey = new Model(toSurveySchema(imported));

  assert.deepEqual(survey.pages.map(({ name }) => name), ['coordonnees', 'projet']);
  assert.equal(survey.getQuestionByName('nom').isRequired, true);
  survey.setValue('statut', 'particulier');
  assert.equal(survey.getQuestionByName('activite').isVisible, false);
  survey.setValue('statut', 'entreprise');
  assert.equal(survey.getQuestionByName('activite').isVisible, true);
  survey.dispose();
});

test('reports references in expressions that the editor cannot update', () => {
  const json = {
    calculatedValues: [{ name: 'resultat', expression: '{statut}' }],
    pages: [
      { elements: [{ type: 'dropdown', name: 'statut', choices: [{ value: 1, visibleIf: '{nom} notempty' }, 2] }] },
      { title: 'Projet', visibleIf: '{statut} = 1', elements: [
        { type: 'text', name: 'nom' },
        { type: 'text', name: 'activite', visibleIf: '{statut} = 1' },
        { type: 'panel', name: 'details', elements: [{ type: 'text', name: 'detail', enableIf: '{statut} = 1' }] },
      ] },
    ],
  };
  const draft = parseSurveyDocument(JSON.stringify(json));
  const [status, name, activity] = draft.pages.flatMap(({ elements }) => elements.map(({ definition }) => definition));
  const conditions = inspectQuestionConditions([status, name, activity]);
  assert.equal(conditions.get(activity).editable.value, '1');

  const expressions = inspectPreservedExpressions(draft, conditions);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [status]), [
    'Formulaire (calculatedValues[1].expression)', 'Projet (visibleIf)', 'details (elements[1].enableIf)',
  ]);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [name]), ['statut (choices[1].visibleIf)']);
});
