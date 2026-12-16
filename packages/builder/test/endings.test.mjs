import assert from 'node:assert/strict';
import { Model } from 'survey-core';
import { test } from 'vitest';
import { inspectSurveyCompatibility } from '../dist/survey-compatibility.js';
import { parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { remapEndings, renamableEndings } from '../dist/survey-endings.js';
import { getAffectedPreservedExpressions, getCalculationUsages, inspectPreservedExpressions } from '../dist/survey-expressions.js';

const question = { type: 'text', name: 'code' };
const parse = document => parseSurveyDocument(JSON.stringify(document));

test('une adresse seule protège sa réponse et un calcul, sans suivre les homonymes de l’hôte', () => {
  const host = { navigateToUrl: '/hote/{code}', navigateToUrlOnCondition: [{ expression: '{code}', url: '/{code}' }] };
  const draft = parse({
    pages: [{ ...host, elements: [{ ...question, ...host }] }], metadata: host,
    navigateToUrl: '/fin/{CODE}', navigateToUrlOnCondition: [
      { url: '/code/%7Bcode%7D', metadata: host },
      { expression: "true and 'x' != '{code}'", url: '/{code}/{total}' },
    ], calculatedValues: [{ name: 'total', expression: '2 + 2' }],
  });
  const index = inspectPreservedExpressions(draft, new Map());
  assert.deepEqual(getAffectedPreservedExpressions(index, [draft.pages[0].elements[0].definition], { removingQuestions: true }), [
    'Formulaire (navigateToUrl)', 'Formulaire (navigateToUrlOnCondition[2].url)',
  ]);
  assert.deepEqual(getCalculationUsages(index, [], 'total', 0), ['Formulaire (navigateToUrlOnCondition[2].url)']);
});

test('remplace la racine des références dans les deux langues, conserve les constantes et rend les deux fins', () => {
  const form = {
    locale: 'fr', navigateToUrl: '/fin/{ code }',
    navigateToUrlOnCondition: [
      { expression: "{CODE} = 'R42' and {code} != '{code}'", url: { fr: '/ok/{code}', en: '/done/{code}' }, id: '{code}' },
      { expression: 'false', url: '/code/%7Bcode%7D' },
    ],
    completedHtml: '<p>{code}</p>',
    completedHtmlOnCondition: [{ expression: "{code} = 'R42'", html: { fr: '<p>Merci {code}</p>', en: 'Thanks {code}' } }],
    metadata: { url: '{code}', navigateToUrl: '{code}' }, elements: [question],
  };
  const draft = parse(form);
  draft.properties = remapEndings(draft.properties, new Map([['code', 'reference']]));
  draft.pages[0].elements[0].definition.name = 'reference';
  const document = toSurveySchema(draft);
  assert.deepEqual(document.metadata, form.metadata);
  assert.deepEqual(document.navigateToUrlOnCondition, [
    { expression: "{reference} = 'R42' and {reference} != '{code}'", url: { fr: '/ok/{reference}', en: '/done/{reference}' }, id: '{code}' },
    form.navigateToUrlOnCondition[1],
  ]);
  const model = new Model(toSurveySchema(parse(document)));
  try {
    model.data = { reference: 'R43' };
    assert.equal(model.getNavigateToUrl(), '/fin/R43');
    model.data = { reference: 'R42' };
    assert.equal(model.getNavigateToUrl(), '/ok/R42');
    assert.match(model.processedCompletedHtml, /Merci R42/);
    model.locale = 'en';
    assert.equal(model.getNavigateToUrl(), '/done/R42');
    assert.match(model.processedCompletedHtml, /Thanks R42/);
    assert.deepEqual(model.data, { reference: 'R42' });
  } finally {
    model.dispose();
  }
});

test('distingue les alias partagés, les variables SurveyJS et les références absentes dans les diagnostics', () => {
  const document = {
    elements: [{ ...question, valueName: 'commun' }, { type: 'text', name: 'autre', valueName: 'commun' }],
    calculatedValues: [{ name: 'total', expression: '42' }],
    navigateToUrl: '/{locale}/{total}/{commun}',
    navigateToUrlOnCondition: [{ expression: 'true', url: '/{inconnu}' }],
  };
  const diagnostics = inspectSurveyCompatibility(document);
  assert.deepEqual(diagnostics.map(item => item.path), ['navigateToUrl', 'navigateToUrlOnCondition[0].url']);
  assert.match(diagnostics[0].message, /ambiguë.*commun/);
  assert.match(diagnostics[1].message, /introuvable.*inconnu/);
  const draft = parse(document);
  const index = inspectPreservedExpressions(draft, new Map());
  const renameEndings = renamableEndings(index.endings, draft.pages[0].elements[0].definition);
  assert.deepEqual(getAffectedPreservedExpressions(index, [draft.pages[0].elements[0].definition], { renameEndings }),
    ['Formulaire (navigateToUrl)']);
  assert.deepEqual(renameEndings, []);
  assert.deepEqual(toSurveySchema(draft), document);
});
