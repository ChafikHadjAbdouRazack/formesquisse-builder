import assert from 'node:assert/strict';
import { test } from 'vitest';
import { Model } from 'survey-core';
import {
  createConditionExpression, createRuleExpression, getAffectedConditions, getConditionQuestions, inspectConditions,
} from '../dist/question-conditions.js';
import { parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { inspectSurveyConditions } from '../dist/survey-expressions.js';
import { getSurveyLayout } from '../dist/survey-layout.js';

function text(name, visibleIf) {
  const question = { type: 'text', name, title: name };
  return visibleIf === undefined ? question : { ...question, visibleIf };
}

function inspectQuestionConditions(questions) {
  const sources = new Map(questions.map((question) => [question.name, question]));
  const options = { editable: true, knownReferences: new Set() };
  return new Map(questions.map((question) => [question, inspectConditions(question, sources, options)]));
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

test('keeps nested ET/OU, choice values and literal text when a source is renamed', () => {
  const profile = { type: 'radiogroup', name: 'profil', choices: ['individuel', 'groupe', 'absent'] };
  const participants = { ...text('participants'), inputType: 'number' };
  const invitation = text('invitation');
  const original = "{participants} >= 3 and ({profil} = 'groupe' or {invitation} = '{profil}')";
  const target = text('organisation', original);
  const conditions = inspectQuestionConditions([profile, participants, invitation, target]);
  const rule = conditions.get(target).visibleIf;
  assert.deepEqual(rule.references, ['participants', 'profil', 'invitation']);
  assert.equal(createRuleExpression(rule.editable), original);
  assert.equal(getAffectedConditions(conditions, [profile], { choiceValue: 'individuel' }).length, 0);
  assert.equal(getAffectedConditions(conditions, [profile], { choiceValue: 'groupe' }).length, 1);

  const renamed = { ...profile, name: 'profil_visite' };
  const expression = createRuleExpression(rule.editable, { from: profile, to: renamed });
  assert.equal(expression, "{participants} >= 3 and ({profil_visite} = 'groupe' or {invitation} = '{profil}')");
  const schema = { elements: [renamed, participants, invitation, { ...target, visibleIf: expression }] };
  const survey = new Model(toSurveySchema(parseSurveyDocument(JSON.stringify(schema))));
  for (const [profileValue, count, invitationValue, expected] of [
    ['groupe', 3, 'non', true],
    ['groupe', 2, '{profil}', false],
    ['individuel', 3, 'non', false],
    ['individuel', 3, '{profil}', true],
  ]) {
    survey.data = { profil_visite: profileValue, participants: count, invitation: invitationValue };
    assert.equal(survey.getQuestionByName('organisation').isVisible, expected);
  }
  survey.dispose();
});

test('inspects page, panel and question rules and diagnoses invalid imports without changing them', () => {
  const schema = {
    calculatedValues: [{ name: 'seuil', expression: '3' }],
    pages: [
      { name: 'inscription', elements: [text('profil'), { ...text('participants'), inputType: 'number' }] },
      { name: 'dossier', visibleIf: "{profil} = 'groupe' and {participants} >= 3", elements: [
        { type: 'panel', name: 'coordonnees', enableIf: "{profil} = 'groupe' or {participants} >= 5",
          requiredIf: "{profil} = 'groupe' and {participants} >= 3", elements: [
            text('organisation'),
            text('syntax', '{profil} ='),
            text('missing', '{ancien_profil} = {seuil}'),
          ] },
      ] },
    ],
  };
  const draft = parseSurveyDocument(JSON.stringify(schema));
  const { targets, conditions } = inspectSurveyConditions(draft, getSurveyLayout(draft.pages).elements);
  const [, page, , , panel, , invalid, missing] = targets;
  assert.equal(createRuleExpression(conditions.get(page.definition).visibleIf.editable), schema.pages[1].visibleIf);
  assert.equal(createRuleExpression(conditions.get(panel.definition).enableIf.editable), schema.pages[1].elements[0].enableIf);
  assert.equal(conditions.get(invalid.definition).visibleIf.invalidSyntax, true);
  assert.deepEqual(conditions.get(missing.definition).visibleIf.missingReferences, ['ancien_profil']);
  assert.deepEqual(toSurveySchema(draft), schema);

  const survey = new Model(toSurveySchema(draft));
  const group = survey.getPanelByName('coordonnees');
  assert.equal(survey.getPageByName('dossier').isVisible, false);
  assert.equal(group.isReadOnly, true);
  assert.equal(group.isRequired, false);
  survey.data = { profil: 'groupe', participants: 3 };
  assert.equal(survey.getPageByName('dossier').isVisible, true);
  assert.equal(group.isReadOnly, false);
  assert.equal(group.isRequired, true);
  survey.dispose();
});

test('keeps global and occurrence responses distinct in a rule inside a repeated panel', () => {
  const expression = "{canal} = 'contact' and ({panel.canal} = 'telephone' or {panel.priorite} = 'oui')";
  const draft = parseSurveyDocument(JSON.stringify({ elements: [
    text('canal'),
    { type: 'paneldynamic', name: 'contacts', panelCount: 2, templateElements: [
      text('canal'), text('priorite'), text('detail', expression),
    ] },
  ] }));
  const { elements } = getSurveyLayout(draft.pages);
  const { conditions } = inspectSurveyConditions(draft, elements);
  const [global, , local, , target] = elements.map(({ entry }) => entry.definition);
  const { sources, editable } = conditions.get(target).visibleIf;
  assert.equal(createRuleExpression(editable), expression);
  assert.ok(sources.includes(global) && sources.includes(local));
  assert.equal(createRuleExpression(editable, { from: local, to: { ...local, name: 'contact_canal' } }),
    "{canal} = 'contact' and ({panel.contact_canal} = 'telephone' or {panel.priorite} = 'oui')");

  const survey = new Model(toSurveySchema(draft));
  survey.setValue('canal', 'contact');
  survey.setValue('contacts', [{ canal: 'courriel', priorite: 'oui' }, { canal: 'courriel', priorite: 'non' }]);
  const [first, second] = survey.getQuestionByName('contacts').panels;
  assert.equal(first.getQuestionByName('detail').isVisible, true);
  assert.equal(second.getQuestionByName('detail').isVisible, false);
  survey.setValue('canal', 'autre');
  assert.equal(first.getQuestionByName('detail').isVisible, false);
  survey.dispose();
});

test('round-trips typed calculation, matrix and neighboring occurrence comparisons', () => {
  const schema = {
    calculatedValues: [
      { name: 'total', expression: '{indisponible} + 1' },
      { name: 'autorise', expression: '{total} >= 2' },
    ],
    elements: [
      { ...text('indisponible', '{autorise} = true'), inputType: 'number' },
      { type: 'matrixdropdown', name: 'stocks', rows: ['carnets'], columns: [{ name: 'quantite', cellType: 'text', inputType: 'number' }] },
      { type: 'matrixdynamic', name: 'materiel', rowCount: 1, columns: [{ name: 'reference', cellType: 'text' }] },
      text('message', "{autorise} = true and {stocks.carnets.quantite} >= 3 and {materiel[0].reference} = 'A'"),
      { type: 'paneldynamic', name: 'contacts', panelCount: 3, templateElements: [
        text('canal'),
        text('local', "{panel.canal} = 'oui'"),
        text('precedent', "{prevPanel.canal} = 'oui'"),
        text('suivant', "{nextPanel.canal} = 'oui'"),
        text('index', '{panelIndex} = 1'),
        { type: 'paneldynamic', name: 'notes', panelCount: 1, templateElements: [
          text('detail', "{parentPanel.canal} = 'oui'"),
        ] },
      ] },
    ],
  };
  const draft = parseSurveyDocument(JSON.stringify(schema));
  const { conditions, targets } = inspectSurveyConditions(draft, getSurveyLayout(draft.pages).elements);
  const definitions = new Map(targets.map(({ definition }) => [definition.name, definition]));
  for (const name of ['message', 'local', 'precedent', 'suivant', 'index', 'detail']) {
    const definition = definitions.get(name);
    const rule = conditions.get(definition).visibleIf;
    assert.deepEqual(rule.missingReferences, []);
    assert.equal(createRuleExpression(rule.editable), definition.visibleIf);
  }
  assert.equal(conditions.get(definitions.get('indisponible')).visibleIf.editable, undefined);

  const stock = definitions.get('stocks');
  const rule = conditions.get(definitions.get('message')).visibleIf.editable;
  assert.equal(createRuleExpression(rule, { from: stock, to: { ...stock, name: 'stock_atelier' } }),
    "{autorise} = true and {stock_atelier.carnets.quantite} >= 3 and {materiel[0].reference} = 'A'");
  const canal = definitions.get('canal');
  const parentRule = conditions.get(definitions.get('detail')).visibleIf.editable;
  assert.equal(createRuleExpression(parentRule, { from: canal, to: { ...canal, name: 'mode' } }), "{parentPanel.mode} = 'oui'");
  assert.equal(getAffectedConditions(conditions, [stock], {
    memberChanged: ({ reference }) => reference.suffix === '.carnets.quantite',
  }).length, 1);

  const survey = new Model(toSurveySchema(draft));
  survey.data = {
    indisponible: 1,
    stocks: { carnets: { quantite: 3 } },
    materiel: [{ reference: 'A' }],
    contacts: [{ canal: 'non', notes: [{}] }, { canal: 'oui', notes: [{}] }, { canal: 'non', notes: [{}] }],
  };
  assert.equal(survey.getQuestionByName('message').isVisible, true);
  survey.setValue('stocks', { carnets: { quantite: 2 } });
  assert.equal(survey.getQuestionByName('message').isVisible, false);
  const panels = survey.getQuestionByName('contacts').panels;
  for (const [name, expected] of [
    ['local', [false, true, false]],
    ['precedent', [false, false, true]],
    ['suivant', [true, false, false]],
    ['index', [false, true, false]],
  ]) {
    assert.deepEqual(panels.map((panel) => panel.getQuestionByName(name).isVisible), expected);
  }
  assert.deepEqual(panels.map((panel) => panel.getQuestionByName('notes').panels[0].getQuestionByName('detail').isVisible),
    [false, true, false]);
  survey.dispose();
});
