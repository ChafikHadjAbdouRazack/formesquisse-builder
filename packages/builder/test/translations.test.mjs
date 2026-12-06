import assert from 'node:assert/strict';
import { Model } from 'survey-core';
import { test } from 'vitest';
import { parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { exportTranslationCsv, importTranslationCsv } from '../dist/survey-translations-csv.js';
import {
  configureSurveyLocales, getSurveyLocales, getTranslationGroups, updateSurveyTranslations,
} from '../dist/survey-translations.js';

function getFields(draft) {
  return getTranslationGroups(draft).flatMap(({ fields }) => fields);
}

test('échange les textes sur des clés stables et conserve les valeurs, les règles et les métadonnées', () => {
  const document = {
    locale: 'fr',
    title: { default: 'Inscription', fr: 'Inscription à l’atelier', annotation: { source: 'CMS' } },
    questions: [
      {
        type: 'radiogroup', name: 'participation', title: 'Participation',
        choices: ['sur_site|Sur site', { value: 42, text: 'À distance', distant: true }, false],
      },
      {
        type: 'text', name: 'nom', title: 'Nom complet', visibleIf: '{participation} = 42',
        validators: [{ type: 'text', minLength: 2, text: 'Saisissez au moins deux caractères.' }],
      },
    ],
    referenceExterne: { campagne: 'atelier' },
  };
  const draft = parseSurveyDocument(JSON.stringify(document));
  const fields = getFields(draft);
  const csv = [
    'champ;en',
    '/formulaire/title;Registration',
    '/elements/nom/nom/validators/1/text/text;"Use at least ""two"" letters.\nThanks!"',
    '/elements/nom/participation/choices/42;Remote',
    '/elements/nom/participation/choices/sur_site|Sur site;On site',
    '/elements/nom/participation/choices/false;Undecided',
  ].join('\r\n');
  const translated = importTranslationCsv(draft, fields, csv);
  const schema = toSurveySchema(translated);

  assert.deepEqual(schema, {
    ...document,
    title: { ...document.title, en: 'Registration' },
    questions: [
      { ...document.questions[0], choices: [
        { value: 'sur_site|Sur site', text: { default: 'Sur site', en: 'On site' } },
        { value: 42, text: { default: 'À distance', en: 'Remote' }, distant: true },
        { value: false, text: { en: 'Undecided' } },
      ] },
      { ...document.questions[1], validators: [
        { type: 'text', minLength: 2, text: { default: 'Saisissez au moins deux caractères.', en: 'Use at least "two" letters.\nThanks!' } },
      ] },
    ],
  });
  assert.deepEqual(toSurveySchema(draft), document);

  const model = new Model(schema);
  const participation = model.getQuestionByName('participation');
  assert.deepEqual(participation.choices.map(({ value, text }) => [value, text]), [['sur_site', 'Sur site'], [42, 'À distance'], [false, 'false']]);
  model.locale = 'en-GB';
  assert.equal(model.title, 'Registration');
  assert.deepEqual(participation.choices.map(({ value, text }) => [value, text]), [['sur_site', 'On site'], [42, 'Remote'], [false, 'Undecided']]);
  participation.value = 42;
  assert.equal(model.getQuestionByName('nom').visible, true);

  const restored = parseSurveyDocument(JSON.stringify(schema));
  const restoredFields = getFields(restored);
  const exported = exportTranslationCsv(restoredFields, getSurveyLocales(restored, restoredFields));
  assert.equal(importTranslationCsv(restored, restoredFields, exported), restored);
});

test('préserve les langues sans traduction, les clés des modèles répétés et les textes ressemblant à une formule', () => {
  const draft = parseSurveyDocument(JSON.stringify({ locale: 'fr', elements: [
    { type: 'paneldynamic', name: 'inscrits', templateElements: [{ type: 'text', name: 'contact', title: 'Nom' }] },
    { type: 'paneldynamic', name: 'invites', templateElements: [{ type: 'text', name: 'contact', title: 'Invité' }] },
  ] }));
  const configured = configureSurveyLocales(draft, ['en', 'de']);
  const fields = getFields(configured);
  const first = fields.find(({ id }) => id === '/elements/modele/nom/inscrits/nom/contact/title');
  const second = fields.find(({ id }) => id === '/elements/modele/nom/invites/nom/contact/title');
  assert.ok(first && second);
  const translated = updateSurveyTranslations(configured, [
    { field: first, locale: 'en', text: '  =Name' },
    { field: second, locale: 'en', text: "'Guest" },
  ]);
  const translatedFields = getFields(translated);
  const csv = exportTranslationCsv(translatedFields, getSurveyLocales(translated, translatedFields));
  assert.match(csv, /\uFEFFchamp,default,fr,en,de\r\n/);
  assert.match(csv, /,'  =Name,/);
  assert.match(csv, /,''Guest,/);

  const restored = importTranslationCsv(configured, fields, csv);
  assert.deepEqual(toSurveySchema(restored), toSurveySchema(translated));
  const withoutEnglish = importTranslationCsv(restored, getFields(restored), 'champ,en\n/elements/modele/nom/inscrits/nom/contact/title,\n');
  assert.deepEqual(toSurveySchema(withoutEnglish).elements[0].templateElements[0].title, { default: 'Nom' });
  assert.deepEqual(getSurveyLocales(withoutEnglish, getFields(withoutEnglish)), ['fr', 'en', 'de']);
});

test('refuse un CSV mal formé ou incompatible sans appliquer ses premières lignes', () => {
  const source = { locale: 'fr', elements: [{ type: 'text', name: 'nom', title: { default: 'Nom', en: { opaque: true } } }] };
  const draft = parseSurveyDocument(JSON.stringify(source));
  const fields = getFields(draft);
  const valid = 'champ,fr\n/elements/nom/nom/title,Nom du contact\n';

  assert.throws(() => importTranslationCsv(draft, fields, valid + '/elements/nom/absent/title,Texte'), /champ.*introuvable/);
  assert.throws(() => importTranslationCsv(draft, fields, valid + '/elements/nom/nom/title,Autre nom'), /présent plusieurs fois/);
  assert.throws(() => importTranslationCsv(draft, fields, valid + '/formulaire/title'), /nombre de colonnes/);
  assert.throws(() => importTranslationCsv(draft, fields, valid + '/formulaire/title,"Titre'), /Guillemets non fermés/);
  assert.throws(() => importTranslationCsv(draft, fields, 'champ,fr,fr\n'), /code de langue invalide ou répété/);
  assert.throws(() => importTranslationCsv(draft, fields, 'champ,en\n/elements/nom/nom/title,Name'), /format conservé/);
  assert.deepEqual(toSurveySchema(draft), source);
});
