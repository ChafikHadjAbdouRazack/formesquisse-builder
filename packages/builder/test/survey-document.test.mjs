import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { ComponentCollection, Model } from 'survey-core';
import 'survey-core/i18n/french';
import { getFieldTemplates } from '../dist/editor-configuration.js';
import { getAffectedConditions, getConditionOperators } from '../dist/question-conditions.js';
import { canEditRatingScale, createQuestion, getPreservedQuestionProperties, isEditableQuestion, questionTypes } from '../dist/question-types.js';
import { describeSurveyDocument, parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { getAffectedPreservedExpressions, inspectPreservedExpressions, inspectSurveyConditions } from '../dist/survey-expressions.js';
import { getContainerId, getElementRows, getPaletteInsertion, getSurveyLayout, moveSurveyElement } from '../dist/survey-layout.js';
import { getAffectedTriggers, getTriggerAnswers, getTriggerQuestions, hasUneditableTriggerReference, inspectSurveyTriggers, renameTriggerQuestions } from '../dist/survey-triggers.js';
import { createPreviewSurveyModel, createSurveyModel } from '../dist/survey-view.js';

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
  'coordonnees-en-panneaux',
  'champs-enrichis',
  'matrices',
  'contacts-repetables',
  'regles-composees',
  'navigation-declencheurs',
  'fichiers-signature',
  'configuration-integrateur',
  'reglages-formulaire',
])('exports %s without losing any SurveyJS properties', (name) => {
  const json = example(name);
  const exported = JSON.stringify(toSurveySchema(parseSurveyDocument(`\uFEFF${json}`)));
  assert.deepEqual(JSON.parse(exported), JSON.parse(json));
});

test('offers each template once for an allowed question type registered with SurveyJS', () => {
  const customType = 'reference-integrateur';
  ComponentCollection.Instance.add({ name: customType, questionJSON: { type: 'text' } });
  try {
    const fieldTemplates = [
      { id: 'places', label: 'Nombre de places', definition: { type: 'text', inputType: 'number', min: 1 } },
      { id: 'places', label: 'Double', definition: { type: 'text', inputType: 'number' } },
      { id: 'reference', label: 'Référence', definition: { type: customType } },
      { id: 'texte', label: 'Texte', definition: { type: 'text' } },
      { id: 'manquant', label: 'Type absent', definition: { type: 'type-inconnu' } },
    ];
    const paletteTypes = ['number', customType, 'type-inconnu'];
    assert.deepEqual(getFieldTemplates({ fieldTemplates, paletteTypes }), [fieldTemplates[0], fieldTemplates[2]]);
    const schema = { elements: [{ ...fieldTemplates[2].definition, name: 'reference' }] };
    assert.equal(new Model(schema).getQuestionByName('reference')?.getType(), customType);
  } finally {
    ComponentCollection.Instance.remove(customType);
  }
});

test('recognizes advanced attachment settings and preserves unknown properties', () => {
  const file = { ...createQuestion('file', 'piece'), acceptedTypes: ['.pdf', 'image/*'], confirmDelete: false };
  const signature = { ...createQuestion('signaturepad', 'accord'), penMinWidth: 1 };
  assert(isEditableQuestion(file));
  assert(isEditableQuestion(signature));
  assert.deepEqual(getPreservedQuestionProperties({ ...file, referenceExterne: 'PIECE-01' }), ['referenceExterne']);
  assert.deepEqual(getPreservedQuestionProperties(signature), []);
  assert.equal(signature.signatureAutoScaleEnabled, true);

  const older = { elements: [file, { ...signature, signatureWidth: '420px' }] };
  const draft = parseSurveyDocument(JSON.stringify(older));
  assert.equal(describeSurveyDocument(draft).readOnly, 1);
  assert.deepEqual(toSurveySchema(draft), older);
});

test('keeps template names, scoped rules and SurveyJS occurrence limits after JSON round trips', () => {
  const draft = parseSurveyDocument(example('contacts-repetables'));
  assert.deepEqual(describeSurveyDocument(draft), { pages: 1, elements: 4, readOnly: 0 });
  const schema = toSurveySchema(draft);
  for (const definition of [schema, toSurveySchema(parseSurveyDocument(JSON.stringify(schema)))]) {
    const survey = new Model(definition);
    const contacts = survey.getQuestionByName('contacts');
    assert.equal(contacts.panelCount, 1);
    assert.equal(contacts.canRemovePanel, false);
    contacts.addPanel();
    contacts.addPanel();
    assert.equal(contacts.panelCount, 3);
    assert.equal(contacts.canAddPanel, false);

    const [first, second] = contacts.panels;
    const firstPhone = first.getQuestionByName('telephone');
    const secondPhone = second.getQuestionByName('telephone');
    first.getQuestionByName('canal').value = 'telephone';
    second.getQuestionByName('canal').value = 'courriel';
    assert.equal(firstPhone.isVisible, true);
    assert.equal(firstPhone.isRequired, false);
    assert.equal(secondPhone.isVisible, false);
    first.getQuestionByName('nom').value = 'Amina';
    assert.equal(firstPhone.isRequired, true);
    firstPhone.value = '01 23 45 67';
    contacts.removePanel(2);
    contacts.removePanel(1);
    assert.equal(contacts.canRemovePanel, false);
    assert.deepEqual(survey.data, { contacts: [{ nom: 'Amina', canal: 'telephone', telephone: '01 23 45 67' }] });
    survey.dispose();
  }
});

test('keeps template references in their scope and preserves older opaque definitions', () => {
  const schema = { elements: [
    { type: 'text', name: 'nom' },
    { type: 'paneldynamic', name: 'contacts', templateTitle: 'Contact {panel.nom}', questions: [
      { type: 'panel', name: 'identite', elements: [{ type: 'text', name: 'nom' }] },
      { type: 'text', name: 'detail', visibleIf: "{panel.nom} = 'A'" },
      { type: 'paneldynamic', name: 'adresses', templateElements: [
        { type: 'text', name: 'nom', enableIf: '{parentPanel.nom} notempty' },
      ] },
    ] },
    { type: 'paneldynamic', name: 'autres', templateElements: [{ type: 'text', name: 'nom' }] },
    { type: 'text', name: 'suivi', requiredIf: '{contacts[0].nom} notempty' },
    { type: 'paneldynamic', name: 'ancien', templateElements: [{ type: 'text', name: 'a' }, { type: 'text', name: 'A' }] },
  ] };
  const draft = parseSurveyDocument(JSON.stringify(schema));
  const { elements, containers } = getSurveyLayout(draft.pages);
  const [rootName, contacts, , contactName, detail, , , other, otherName] = elements;
  const { conditions } = inspectSurveyConditions(draft, elements);
  assert.equal(conditions.get(detail.entry.definition).visibleIf.editable.source, contactName.entry.definition);
  assert.equal(conditions.get(detail.entry.definition).visibleIf.editable.localToPanel, true);
  const expressions = inspectPreservedExpressions(draft, conditions);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [contactName.entry.definition]), [
    'contacts (templateTitle)', 'contacts › adresses › nom (enableIf)', 'suivi (requiredIf)',
  ]);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [rootName.entry.definition, otherName.entry.definition]), []);
  assert.equal(describeSurveyDocument(draft).readOnly, 1);
  assert.deepEqual(toSurveySchema(draft), schema);

  const model = containers.find(({ container }) => container === contacts.entry);
  const otherModel = containers.find(({ container }) => container === other.entry);
  assert.equal(moveSurveyElement(draft.pages, rootName, model, 1), undefined);
  assert.equal(moveSurveyElement(draft.pages, contactName, otherModel, 1), undefined);
  const moved = moveSurveyElement(draft.pages, contactName, model, 1);
  const expected = structuredClone(schema);
  const children = expected.elements[1].questions;
  children.splice(1, 0, children[0].elements.pop());
  assert.deepEqual(toSurveySchema({ ...draft, pages: moved.pages }), expected);
});

test('creates enriched questions and keeps their native SurveyJS answer values through export and import', () => {
  const types = ['rating', 'ranking', 'imagepicker', 'multipletext'];
  const defaults = types.map((type) => createQuestion(type, type));
  assert(defaults.every(isEditableQuestion));
  assert(defaults.every((question) => getConditionOperators(question).length === 0));
  const created = new Model({ elements: defaults });
  assert.deepEqual(created.getAllQuestions().map((question) => question.getType()), types);
  assert.equal(created.getQuestionByName('imagepicker').showLabel, true);
  assert.deepEqual(created.getQuestionByName('multipletext').items.map(({ name }) => name), ['champ_1', 'champ_2']);
  created.dispose();

  const draft = parseSurveyDocument(example('champs-enrichis'));
  assert.deepEqual(describeSurveyDocument(draft), { pages: 1, elements: 4, readOnly: 0 });
  const schema = toSurveySchema(draft);
  const reimported = toSurveySchema(parseSurveyDocument(JSON.stringify(schema)));
  for (const definition of [schema, reimported]) {
    const survey = new Model(definition);
    const rating = survey.getQuestionByName('note');
    assert.equal(rating.rateType, 'stars');
    rating.selectItem(rating.visibleRateValues.find(({ value }) => value === 6));
    survey.getQuestionByName('priorites').value = ['echange', 'pratique', 'questions'];
    const images = survey.getQuestionByName('carnets');
    assert.deepEqual(images.choices.map(({ text }) => text), ['Bleu ardoise', 'Vert forêt']);
    images.value = ['ardoise', 'foret'];
    const contact = survey.getQuestionByName('contact');
    contact.items[0].value = 'Cotonou';
    contact.items[1].value = 'atelier@example.test';
    assert.equal(contact.items[1].inputType, 'email');
    assert.equal(contact.items[1].isRequired, true);
    assert.deepEqual(survey.data, {
      note: 6, priorites: ['echange', 'pratique', 'questions'], carnets: ['ardoise', 'foret'],
      contact: { ville: 'Cotonou', courriel: 'atelier@example.test' },
    });
    assert.match(survey.processedCompletedHtml, /Ordre echange,pratique,questions.*Carnets ardoise,foret/);
    survey.dispose();
  }
});

test('preserves custom scales and distinguishes references to separate text items', () => {
  const schema = {
    elements: [
      { type: 'rating', name: 'note', rateValues: [{ value: 2, text: { fr: 'Quelques progrès' }, source: 'atelier' }, 7] },
      { type: 'multipletext', name: 'contact', valueName: 'reponse', items: [
        { name: 'ville', title: { fr: 'Ville' }, placeholder: { fr: 'Exemple Cotonou' } },
        { name: 'CHAMP_9', title: 'Téléphone', inputType: 'tel', referenceExterne: 'TEL' },
      ] },
      { type: 'text', name: 'quartier', title: 'Quartier', visibleIf: "{reponse.ville} = 'Cotonou'" },
      { type: 'text', name: 'indicatif', title: 'Indicatif', visibleIf: "startsWith({reponse.CHAMP_9}, '+229')" },
    ],
  };
  const draft = parseSurveyDocument(JSON.stringify(schema));
  const [rating, contact] = draft.pages[0].elements;
  assert(isEditableQuestion(rating.definition));
  assert.equal(canEditRatingScale(rating.definition), false);
  assert.equal(contact.nextOptionNumber, 10);
  assert.deepEqual(toSurveySchema(draft), schema);
  const { conditions } = inspectSurveyConditions(draft, getSurveyLayout(draft.pages).elements);
  const preserved = inspectPreservedExpressions(draft, conditions);
  const affected = getAffectedConditions(conditions, [contact.definition], {
    memberChanged: ({ reference }) => reference.suffix === '.ville',
  });
  assert.deepEqual(affected.map(({ target }) => target.name), ['quartier']);
  assert.deepEqual(getAffectedPreservedExpressions(preserved, [contact.definition], { itemName: 'ville' }), []);
  assert.deepEqual(getAffectedPreservedExpressions(preserved, [contact.definition], { itemName: 'CHAMP_9' }), ['Indicatif (visibleIf)']);
});

test('keeps SurveyJS matrix answer shapes and row limits through a JSON round trip', () => {
  const types = ['matrix', 'matrixdropdown', 'matrixdynamic'];
  assert(types.map((type) => createQuestion(type, type)).every(isEditableQuestion));
  const draft = parseSurveyDocument(example('matrices'));
  assert.deepEqual(describeSurveyDocument(draft), { pages: 1, elements: 3, readOnly: 0 });
  const schema = toSurveySchema(draft);
  const exported = JSON.stringify(schema);
  for (const definition of [schema, toSurveySchema(parseSurveyDocument(exported))]) {
    const survey = new Model(definition);
    const [satisfaction, formats, supplies] = survey.getAllQuestions();
    assert.deepEqual(survey.getAllQuestions().map((question) => question.getType()), types);
    satisfaction.value = { accueil: 'satisfait', contenu: 'ameliorer' };
    const demonstration = formats.visibleRows[0];
    assert.equal(demonstration.getQuestionByColumnName('precision').isReadOnly, true);
    demonstration.getQuestionByColumnName('modalites').value = ['sur_place', 'en_ligne'];
    assert.equal(demonstration.getQuestionByColumnName('precision').isReadOnly, false);

    assert.equal(supplies.rowCount, 1);
    assert.equal(supplies.canRemoveRows, false);
    const first = supplies.visibleRows[0];
    first.getQuestionByColumnName('article').value = 'Micro';
    const quantity = first.getQuestionByColumnName('quantite');
    assert.equal(quantity.inputType, 'number');
    quantity.value = 2;
    supplies.addRow();
    supplies.visibleRows[1].getQuestionByColumnName('article').value = 'Projecteur';
    assert.equal(supplies.canAddRow, false);
    assert.equal(survey.data.materiel[1].article, 'Projecteur');
    supplies.removeRow(1);

    assert.deepEqual(survey.data, {
      satisfaction: { accueil: 'satisfait', contenu: 'ameliorer' },
      formats: { demonstration: { modalites: ['sur_place', 'en_ligne'] } },
      materiel: [{ article: 'Micro', quantite: 2 }],
    });
    assert.match(survey.processedCompletedHtml, /Lignes de matériel 1/);
    survey.dispose();
  }
});

test('preserves imported matrix definitions and detects a reference to a column in its row', () => {
  const draft = parseSurveyDocument(JSON.stringify({
    elements: [
      { type: 'matrix', name: 'ancien', rows: [1, { value: '1' }], columns: [true, false] },
      { type: 'matrixdropdown', name: 'matrice', columns: [
        { name: 'COLONNE_3', choices: [{ value: 'option_19', text: { fr: 'Oui' }, identifiant: 'OUI' }] },
        { name: 'detail', cellType: 'expression', expression: '{row.COLONNE_3}' },
      ] },
    ],
  }));
  const [oldMatrix, matrix] = draft.pages[0].elements;
  assert.equal(isEditableQuestion(oldMatrix.definition), false);
  assert.equal(isEditableQuestion(matrix.definition), true);
  assert.equal(matrix.nextOptionNumber, 20);
  const expressions = inspectPreservedExpressions(draft, new Map());
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [matrix.definition], { columnName: 'colonne_3' }), [
    'matrice (columns[2].expression)',
  ]);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [matrix.definition], { columnName: 'detail' }), []);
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

test('editing a label preserves custom settings, HTML blocks and complex expressions', () => {
  const json = example('proprietes-supplementaires');
  const draft = parseSurveyDocument(json);
  assert.deepEqual(describeSurveyDocument(draft), { pages: 2, elements: 4, readOnly: 0 });

  const question = draft.pages[0].elements[0];
  question.definition = { ...question.definition, title: 'Votre nom complet' };

  const expected = JSON.parse(json);
  expected.pages[0].elements[0].title = 'Votre nom complet';
  const exported = JSON.stringify(toSurveySchema(draft));
  assert.deepEqual(toSurveySchema(parseSurveyDocument(exported)), expected);
});

test.each([
  ['formulaire-simple', 'Votre nom complet'],
  ['inscription-atelier', 'Nom du responsable'],
  ['parite-creator-types', 'Nom du responsable de la réservation'],
  ['parite-creator-reglages', 'Nom du responsable de la salle'],
])('parité Creator : seul le libellé de %s change après export et réimport', (name, title) => {
  const json = example(name);
  const draft = parseSurveyDocument(json);
  const [contact] = draft.pages[0].elements;
  assert(isEditableQuestion(contact.definition));
  contact.definition = { ...contact.definition, title };

  const expected = JSON.parse(json);
  const contactJson = (expected.pages?.[0] ?? expected).elements[0];
  contactJson.title = title;
  const exported = JSON.stringify(toSurveySchema(draft));
  assert.deepEqual(JSON.parse(exported), expected);
  assert.deepEqual(toSurveySchema(parseSurveyDocument(exported)), expected);
});

test('parité Creator : les sept types sont éditables et conservent leur rendu SurveyJS', () => {
  const draft = parseSurveyDocument(example('parite-creator-types'));
  const elements = draft.pages.flatMap((page) => page.elements.map(({ definition }) => definition));
  const nativeControls = {
    projection: 'boolean',
    equipements: 'tagbox',
    duree: 'slider',
    cout: 'expression',
    consigne: 'html',
    repere: 'image',
    filtre: 'filter',
  };
  assert.equal(describeSurveyDocument(draft).readOnly, 0);

  const survey = new Model(toSurveySchema(draft));
  try {
    for (const [name, type] of Object.entries(nativeControls)) {
      const definition = elements.find((element) => element.name === name);
      assert.equal(definition?.type, type);
      assert.equal(Object.hasOwn(questionTypes, type), true);
      assert.equal(isEditableQuestion(definition), true);
      assert.equal(survey.getQuestionByName(name)?.getType(), type);
    }

    survey.setValue('contact', 'Amina Dossou');
    survey.setValue('projection', false);
    survey.setValue('equipements', ['micro', 'ecran', 'pupitre']);
    assert.equal(survey.getQuestionByName('equipements').validate(), false);
    survey.setValue('equipements', ['micro', 'ecran']);
    assert.equal(survey.getQuestionByName('equipements').validate(), true);
    assert.equal(survey.getValue('projection'), false);
    assert.equal(survey.getValue('cout'), 50);
    survey.setValue('duree', 4);
    assert.equal(survey.getValue('cout'), 100);

    const stock = survey.getQuestionByName('stock');
    assert.equal(survey.getQuestionByName('filtre').getFilterTargetInfo().name, 'stock');
    assert.equal(stock.pageSize, 2);
    assert.deepEqual(stock.visibleRows.map((row) => row.value.materiel), ['Écran', 'Microphone']);
    assert.equal(stock.value[0].materiel, 'Pupitre');
    survey.getQuestionByName('filtre').searchString = 'Microphone';
    assert.deepEqual(stock.visibleRows.map((row) => row.value.materiel), ['Microphone']);
    assert.equal(stock.value.length, 3);
    const responses = Object.keys(survey.data);
    for (const name of ['consigne', 'repere', 'filtre']) assert.ok(!responses.includes(name));
  } finally {
    survey.dispose();
  }
});

test('parité Creator : le quiz importé garde sa minuterie et le moteur calcule le score', () => {
  const json = example('parite-creator-quiz');
  const schema = toSurveySchema(parseSurveyDocument(json));
  assert.deepEqual(schema, JSON.parse(json));

  const survey = new Model(schema);
  try {
    assert.equal(survey.firstPageIsStartPage, true);
    assert.equal(survey.showTimer, true);
    assert.equal(survey.timeLimit, 90);
    assert.equal(survey.timeLimitPerPage, 30);
    assert.equal(survey.timerLocation, 'top');
    assert.equal(survey.timerInfoMode, 'combined');
    assert.equal(survey.getPageByName('capacite').getMaxTimeToFinish(), 30);
    assert.equal(survey.getPageByName('creneau').getMaxTimeToFinish(), 15);
    survey.setValue('jauge', 10);
    survey.setValue('liberation', 'lendemain');
    assert.equal(survey.getQuizQuestionCount(), 2);
    assert.equal(survey.getCorrectAnswerCount(), 1);
    survey.setValue('liberation', 'fin');
    assert.equal(survey.getCorrectAnswerCount(), 2);
  } finally {
    survey.dispose();
  }
});

test('keeps redirect destinations in the public model and removes them from the editor preview', () => {
  const schema = {
    ...JSON.parse(example('reglages-formulaire')),
    navigateToUrl: '?mode=confirmation-test',
    navigateToUrlOnCondition: [{ expression: '{creneau} = "Matin"', url: '/confirmation-matin' }],
  };
  const publicModel = createSurveyModel(schema);
  const previewModel = createPreviewSurveyModel(schema);
  try {
    assert.equal(publicModel.getNavigateToUrl(), '?mode=confirmation-test');
    assert.equal(previewModel.getNavigateToUrl(), undefined);
    publicModel.setValue('creneau', 'Matin');
    previewModel.setValue('creneau', 'Matin');
    assert.equal(publicModel.getNavigateToUrl(), '/confirmation-matin');
    assert.equal(previewModel.getNavigateToUrl(), undefined);
    assert.deepEqual(toSurveySchema(parseSurveyDocument(JSON.stringify(schema))), schema);
  } finally {
    publicModel.dispose();
    previewModel.dispose();
  }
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

test('moves a question between nested containers without changing its data or the list aliases', () => {
  const json = {
    pages: [
      { questions: [{ type: 'text', name: 'code', referenceExterne: 'CP' }] },
      { elements: [{ type: 'panel', name: 'contact', questions: [
        { type: 'panel', name: 'adresse', questions: [{ type: 'text', name: 'ville' }] },
        { type: 'panel', name: 'vide' },
      ] }] },
    ],
  };
  const draft = parseSurveyDocument(JSON.stringify(json));
  const { containers, elements } = getSurveyLayout(draft.pages);
  const address = containers.find(({ container }) => container.definition?.name === 'adresse');
  const contact = elements.find(({ entry }) => entry.definition.name === 'contact');

  assert.deepEqual(describeSurveyDocument(draft), { pages: 2, elements: 5, readOnly: 0 });
  assert.equal(new Set(elements.map(({ entry }) => entry.id)).size, elements.length);
  assert.equal(moveSurveyElement(draft.pages, contact, address, 1), undefined);
  assert.equal(moveSurveyElement(draft.pages, contact, containers.find(({ container }) => container === contact.entry), 0), undefined);

  const moved = moveSurveyElement(draft.pages, elements[0], address, 1);
  const expected = structuredClone(json);
  const [code] = expected.pages[0].questions.splice(0, 1);
  expected.pages[1].elements[0].questions[0].questions.push(code);
  const after = toSurveySchema({ ...draft, pages: moved.pages });

  assert.equal(moved.count, 2);
  assert.deepEqual(after, expected);
  assert.deepEqual(toSurveySchema(draft), json);
  assert.deepEqual(toSurveySchema(parseSurveyDocument(JSON.stringify(after))), expected);
});

test('renders the row order and keeps the moved question name and condition after reimport', () => {
  const draft = parseSurveyDocument(example('coordonnees-en-panneaux'));
  const { containers, elements } = getSurveyLayout(draft.pages);
  const address = containers.find(({ container }) => container.definition?.name === 'adresse');
  const [code] = elements;
  code.entry.definition = { ...code.entry.definition, startWithNewLine: false };
  const moved = moveSurveyElement(draft.pages, code, address, 1);
  const reimported = parseSurveyDocument(JSON.stringify(toSurveySchema({ ...draft, pages: moved.pages })));
  const finalAddress = getSurveyLayout(reimported.pages).containers.find(({ container }) => container.definition?.name === 'adresse');
  assert.deepEqual(getElementRows(finalAddress.container.elements).map((row) => row.map(({ definition }) => definition.name)), [['ville', 'code_postal']]);

  const survey = new Model(toSurveySchema(reimported));
  assert.deepEqual(survey.getAllQuestions().map(({ name }) => name), ['nom', 'ville', 'code_postal', 'indications']);
  assert.equal(survey.getQuestionByName('code_postal').startWithNewLine, false);
  assert.equal(survey.getQuestionByName('indications').isVisible, false);
  survey.setValue('ville', 'Cotonou');
  survey.setValue('code_postal', '01 BP 1234');
  assert.equal(survey.getQuestionByName('indications').isVisible, true);
  survey.dispose();
});

test('starts generating imported option values after the existing ones', () => {
  const json = { elements: [{ type: 'dropdown', name: 'statut', choices: [1, 'option_4', { value: 'option_8' }] }] };
  const draft = parseSurveyDocument(JSON.stringify(json));
  assert.equal(draft.pages[0].elements[0].nextOptionNumber, 9);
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
  const { elements } = getSurveyLayout(draft.pages);
  const [status, name, activity, , detail] = elements.map(({ entry }) => entry.definition);
  const { conditions } = inspectSurveyConditions(draft, elements);
  assert.equal(conditions.get(draft.pages[1].properties).visibleIf.editable.value, '1');
  assert.equal(conditions.get(activity).visibleIf.editable.value, '1');
  assert.equal(conditions.get(detail).enableIf.editable.value, '1');

  const expressions = inspectPreservedExpressions(draft, conditions);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [status]), [
    'Formulaire (calculatedValues[1].expression)',
  ]);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [name]), ['statut (choices[1].visibleIf)']);
});

test('distinguishes question names from answer names when inspecting and renaming triggers', () => {
  const definition = {
    elements: [
      { type: 'text', name: 'depart' },
      { type: 'text', name: 'contact', valueName: 'adresse' },
      { type: 'text', name: 'resultat' },
      { type: 'paneldynamic', name: 'invites', templateElements: [{ type: 'text', name: 'contact_invite' }] },
    ],
    triggers: [
      { type: 'skip', expression: "{depart} = 'oui'", gotoName: 'CONTACT', metadata: { id: 4 } },
      { type: 'copyvalue', expression: "{depart} = 'oui'", fromName: 'adresse', setToName: 'resultat' },
      { type: 'skip', expression: "{depart} = 'non'", gotoName: 'contact_invite' },
      { type: 'runexpression', expression: "{depart} = 'oui'", runExpression: '{depart} + 1' },
      { type: 'extension', expression: "{depart} = 'non'", extra: true },
      { type: 'CompleteTrigger', name: 'depart', operator: 'equal', value: 'non' },
    ],
  };
  const draft = parseSurveyDocument(JSON.stringify(definition));
  const { elements } = getSurveyLayout(draft.pages);
  const { conditions, targets, globalScope } = inspectSurveyConditions(draft, elements);
  const questions = getTriggerQuestions(targets);
  const triggers = inspectSurveyTriggers(draft.properties.triggers, questions, globalScope);
  const [start, contact] = elements.map(({ entry }) => entry.definition);

  assert.equal(triggers[0].destination.question.definition, contact);
  assert.equal(triggers[1].source.question.definition, contact);
  assert.equal(triggers[2].destination.problem, 'Destination introuvable « contact_invite ».');
  assert.equal(triggers[3].destination, undefined);
  assert.equal(triggers[4].editable, false);
  assert.equal(triggers[5].condition.expression, "{depart} equal 'non'");

  const affected = getAffectedTriggers(triggers, [contact]);
  assert.deepEqual(affected.map(({ index }) => index), [0, 1]);
  const renamed = renameTriggerQuestions(triggers, affected, contact, { ...contact, name: 'contact_principal' });
  assert.deepEqual(renamed, [{ ...definition.triggers[0], gotoName: 'contact_principal' }, ...definition.triggers.slice(1)]);
  assert.equal(hasUneditableTriggerReference(triggers[3], start), true);
  const renamedStart = renameTriggerQuestions(triggers, [triggers[0], triggers[5]], start, { ...start, name: 'premiere_reponse' });
  assert.equal(renamedStart[0].expression, "{premiere_reponse} = 'oui'");
  assert.deepEqual(renamedStart[5], { ...definition.triggers[5], name: 'premiere_reponse' });

  const expressions = inspectPreservedExpressions(draft, conditions, elements);
  assert.deepEqual(getAffectedPreservedExpressions(expressions, [start], { skipManagedTriggers: true }), [
    'Formulaire (triggers[5].expression)',
  ]);
  assert.deepEqual(toSurveySchema(draft), definition);
});

test('resolves nested trigger paths, runs both branches and reports a deleted subfield', () => {
  const definition = JSON.parse(example('declencheurs-expressions'));
  definition.elements[1].panelCount = 2;
  definition.triggers = [{
    type: 'runexpression',
    expression: '{places} >= 3 and {participants[1].invites} > 0',
    runExpression: '{participants[1].invites} * 5',
    setToName: 'participants[1].reduction',
    metadata: { id: 40 },
  }];
  definition.calculatedValues = [{ name: 'total', expression: '({places} + {participants[1].invites}) * 10' }];

  function inspect() {
    const draft = parseSurveyDocument(JSON.stringify(definition));
    const { elements } = getSurveyLayout(draft.pages);
    const { targets, globalScope } = inspectSurveyConditions(draft, elements);
    const questions = getTriggerQuestions(targets);
    const answers = getTriggerAnswers(questions, elements);
    return { draft, answers, triggers: inspectSurveyTriggers(draft.properties.triggers, questions, globalScope, answers) };
  }

  const { draft, answers, triggers } = inspect();
  const [trigger] = triggers;
  assert.equal(trigger.editable, true);
  assert.equal(trigger.condition.editable, undefined);
  assert.equal(trigger.destination.problem, undefined);
  assert.equal(trigger.destination.answer, answers.find(({ name }) => name === 'participants[0].reduction'));
  assert.deepEqual(getAffectedTriggers(triggers, [trigger.destination.answer.owners.at(-1)]), [trigger]);
  assert.deepEqual(toSurveySchema(draft), definition);
  const survey = new Model(toSurveySchema(draft));
  survey.setTriggerValue('participants[1].invites', 2, false);
  survey.setValue('places', 1);
  assert.equal(survey.getVariable('total'), 30);
  assert.equal(survey.getValue('participants')[1].reduction, undefined);
  survey.setValue('places', 3);
  assert.equal(survey.getVariable('total'), 50);
  assert.equal(survey.getValue('participants')[1].reduction, 10);
  survey.dispose();

  definition.elements[1].templateElements.pop();
  assert.equal(inspect().triggers[0].destination.problem, 'Destination introuvable « participants[1].reduction ».');
});

test('resolves palette positions in the current container and rejects missing targets', () => {
  const { pages } = parseSurveyDocument(JSON.stringify({ elements: [
    { type: 'panel', name: 'group', elements: [
      { type: 'text', name: 'a' }, { type: 'text', name: 'b', startWithNewLine: false },
    ] },
  ] }));
  const { elements, containers } = getSurveyLayout(pages);
  const [page, panel] = containers;
  const resolve = target => getPaletteInsertion(elements, containers, target);
  const anchor = elements[2].entry.id;
  assert.deepEqual(resolve({ anchor, side: 'before' }), { destination: panel, position: 1 });
  assert.deepEqual(resolve({ anchor, side: 'after' }), { destination: panel, position: 2 });
  assert.deepEqual(resolve(getContainerId(page.container)), { destination: page, position: 1 });
  assert.equal(resolve({ anchor: -1, side: 'after' }), undefined);
  assert.equal(resolve('missing'), undefined);
});
