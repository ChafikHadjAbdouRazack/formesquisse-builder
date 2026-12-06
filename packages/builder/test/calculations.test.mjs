import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Model } from 'survey-core';
import { test } from 'vitest';
import { getCalculationScope, inspectSurveyCalculations } from '../dist/survey-calculations.js';
import { parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { getCalculationUsages, inspectPreservedExpressions, inspectSurveyConditions } from '../dist/survey-expressions.js';
import { getSurveyLayout } from '../dist/survey-layout.js';

test('checks names, syntax and runtime references with SurveyJS', () => {
  const scope = getCalculationScope([{ name: 'prix_unitaire', valueName: 'prix' }], [
    { type: 'setvalue', isVariable: true, setToName: 'taux' },
  ]);
  const [total, answer, alias, duplicate, reserved, invalidName, invalidExpression, custom] = inspectSurveyCalculations([
    { name: 'Total', expression: 'round({prix} * {taux}, 2)' },
    { name: 'PRIX', expression: '1' },
    { name: 'prix_unitaire', expression: '2' },
    { name: 'total', expression: '3' },
    { name: 'locale', expression: '4' },
    { name: 'total[0]', expression: '5' },
    { name: 'incomplet', expression: '{prix} *' },
    { name: 'estimation', expression: "montantHote({tarifs[0].prix}, '{littéral}')" },
  ], scope);

  assert.match(total.nameError, /déjà utilisé/);
  assert.equal(total.expressionError, undefined);
  assert.deepEqual(total.missingReferences, []);
  assert.deepEqual(total.unknownFunctions, []);
  for (const conflict of [answer, alias, duplicate]) assert.match(conflict.nameError, /déjà utilisé/);
  assert.match(reserved.nameError, /réservé/);
  assert.match(invalidName.nameError, /incompatible/);
  assert.match(invalidExpression.expressionError, /Syntaxe SurveyJS/);
  assert.deepEqual(custom.missingReferences, ['tarifs[0].prix']);
  assert.deepEqual(custom.unknownFunctions, ['montantHote']);
});

test('detects every member of a circular dependency and leaves unrelated imports intact', () => {
  const definitions = [
    { name: 'Total', expression: '{majoration[0]}' },
    { name: 'majoration', expression: '{Taux} * 2' },
    { name: 'taux', expression: '{TOTAL}' },
    { name: 'indépendant', expression: "1 + '{total}'", 'x-meta': { version: 1 } },
    { name: 'identité', expression: '{identité}' },
    'extension',
  ];
  const original = structuredClone(definitions);
  const calculations = inspectSurveyCalculations(definitions, getCalculationScope([], undefined));
  for (const calculation of calculations.slice(0, 3)) assert.match(calculation.expressionError, /Dépendance circulaire/);
  assert.equal(calculations[3].expressionError, undefined);
  assert.match(calculations[4].expressionError, /Dépendance circulaire/);
  assert.equal(calculations[5].definition, undefined);
  assert.deepEqual(definitions, original);
});

test('finds dependent localized text, triggers and formulas without matching an expression literal', () => {
  const draft = parseSurveyDocument(JSON.stringify({
    title: { default: 'Total {Total}', fr: 'Montant {total}' },
    completedHtml: '<p>{total}</p>',
    elements: [{ type: 'text', name: 'prix', description: 'Montant {total}' }],
    calculatedValues: [
      { name: 'total', expression: '{prix}' },
      { name: 'tva', expression: '{total} * 0.2' },
      { name: 'litteral', expression: "'{total}'" },
    ],
    triggers: [{ type: 'copyvalue', expression: '{prix} > 0', fromName: 'total', setToName: 'prix' }],
  }));
  const { elements } = getSurveyLayout(draft.pages);
  const { conditions } = inspectSurveyConditions(draft, elements);
  const expressions = inspectPreservedExpressions(draft, conditions, elements);
  const usages = getCalculationUsages(expressions, draft.properties.triggers, 'TOTAL', 0);

  assert.deepEqual(new Set(usages), new Set([
    'Formulaire (title.default)', 'Formulaire (title.fr)', 'Formulaire (completedHtml)',
    'prix (description)', 'Formulaire (calculatedValues[2].expression)', 'Formulaire (triggers[1].fromName)',
  ]));
});

test('recalculates and substitutes the amount and answers after reimport', () => {
  const fixture = JSON.parse(readFileSync(new URL('../../../docs/exemples/calculs-texte-dynamique.json', import.meta.url), 'utf8'));
  fixture.calculatedValues = [
    { name: 'total_ttc', expression: '{total} * 1.2', includeIntoResult: true },
    { name: 'total', expression: '{quantite} * {prix}', 'x-meta': true },
  ];
  fixture.pages[0].elements[1].description = 'Total estimé {total} € pour {quantite} unités';
  const schema = toSurveySchema(parseSurveyDocument(JSON.stringify(fixture)));
  assert.deepEqual(schema, fixture);

  const survey = new Model(schema);
  survey.setValue('quantite', 2);
  survey.setValue('prix', 15);
  assert.equal(survey.getQuestionByName('prix').locDescription.renderedHtml, 'Total estimé 30 € pour 2 unités');
  assert.deepEqual(survey.data, { quantite: 2, prix: 15, total_ttc: 36 });

  survey.setValue('quantite', 3);
  assert.equal(survey.getQuestionByName('prix').locDescription.renderedHtml, 'Total estimé 45 € pour 3 unités');
  assert.equal(survey.data.total_ttc, 54);
});
