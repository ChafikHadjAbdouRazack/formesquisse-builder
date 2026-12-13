import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ComponentCollection, Serializer } from 'survey-core';
import { test } from 'vitest';
import { inspectSurveyCompatibility } from '../dist/survey-compatibility.js';
import { parseSurveyDocument, splitSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { parseFormesquisseTheme } from '../dist/survey-theme.js';
import { getTranslationGroups, updateSurveyTranslations } from '../dist/survey-translations.js';
import { createPreviewSurveyModel } from '../dist/survey-view.js';

function example(name) {
  return readFileSync(new URL(`../../../docs/exemples/${name}.json`, import.meta.url), 'utf8');
}

test('conserve le formulaire et le thème issus de Creator après la modification d’un libellé traduit', () => {
  const source = JSON.parse(example('portabilite-creator'));
  const theme = parseFormesquisseTheme(example('portabilite-creator-theme'));
  const draft = parseSurveyDocument(JSON.stringify({ ...source, formesquisseTheme: theme }));
  const title = getTranslationGroups(draft).flatMap(({ fields }) => fields)
    .find(({ id }) => id === '/elements/nom/nom/title');
  assert.ok(title);
  const edited = updateSurveyTranslations(draft, [{ field: title, locale: 'fr', text: 'Nom du contact' }]);
  const document = toSurveySchema(edited);

  const expected = structuredClone(source);
  expected.pages[0].elements[1].title.fr = 'Nom du contact';
  assert.deepEqual(splitSurveyDocument(document), { definition: expected, theme });
  assert.deepEqual(toSurveySchema(parseSurveyDocument(JSON.stringify(document))), { ...expected, formesquisseTheme: theme });
  assert.deepEqual(theme, JSON.parse(example('portabilite-creator-theme')));

  const preview = createPreviewSurveyModel(document);
  assert.deepEqual(preview.getUsedLocales().sort(), ['en', 'fr']);
  assert.equal(preview.getQuestionByName('nom').title, 'Nom du contact');
  preview.locale = 'en';
  assert.equal(preview.getQuestionByName('nom').title, 'Full name');
  preview.setValue('profil', 'individuel');
  assert.deepEqual(preview.visiblePages.map(({ name }) => name), ['inscription']);
  preview.setValue('profil', 'groupe');
  assert.deepEqual(preview.visiblePages.map(({ name }) => name), ['inscription', 'organisation']);
  assert.equal(preview.getQuestionByName('dossier'), null);
  assert.equal(preview.themeVariables['--sjs2-color-project-brand-600'], '#7c3aed');
});

test('signale les extensions conservées en tenant compte des enregistrements de l’hôte', () => {
  const document = JSON.parse(example('portabilite-creator'));
  assert.deepEqual(inspectSurveyCompatibility(document).map(({ path }) => path), [
    'pages[0].elements[2]',
    'referenceExterne',
  ]);
  assert.deepEqual(inspectSurveyCompatibility(JSON.parse(example('proprietes-supplementaires'))).map(({ path }) => path), [
    'pages[0].elements[1].choices[1].codeExterne',
    'pages[1].parametresExternes',
    'referenceExterne',
  ]);

  const type = 'code-dossier-externe';
  Serializer.addProperty('survey', { name: 'referenceExterne' });
  ComponentCollection.Instance.add({ name: type, questionJSON: { type: 'text' } });
  try {
    assert.deepEqual(inspectSurveyCompatibility(document), []);
  } finally {
    ComponentCollection.Instance.remove(type);
    Serializer.removeProperty('survey', 'referenceExterne');
  }
  assert.deepEqual(document, JSON.parse(example('portabilite-creator')));
});

test('préserve un ancien document Formesquisse et sépare ses deux métadonnées de racine', () => {
  const source = JSON.parse(example('apercu-avance-atelier'));
  const document = toSurveySchema(parseSurveyDocument(example('apercu-avance-atelier')));
  assert.deepEqual(document, source);

  const { formesquisseTheme, formesquisseLocales, ...expected } = source;
  const { definition, theme } = splitSurveyDocument(document);
  assert.deepEqual(definition, expected);
  assert.deepEqual(theme, formesquisseTheme);
  assert.deepEqual(document.formesquisseLocales, formesquisseLocales);
  assert.deepEqual(inspectSurveyCompatibility(document).map(({ path }) => path), ['referenceExterne']);

  const preview = createPreviewSurveyModel({ ...definition, formesquisseTheme: theme });
  assert.equal(preview.getQuestionByName('contact').title, 'Nom du contact');
  preview.locale = 'en';
  assert.equal(preview.getQuestionByName('contact').title, 'Contact name');
});

test('réserve la destination au document Formesquisse et refuse une configuration imbriquée', () => {
  const definition = JSON.parse(example('formulaire-simple'));
  const source = { ...definition, formesquisseDestinationId: 'inconnue' };
  const document = toSurveySchema(parseSurveyDocument(JSON.stringify(source)));
  assert.deepEqual(document, source);
  assert.deepEqual(splitSurveyDocument(document).definition, definition);
  assert.deepEqual(inspectSurveyCompatibility(document), []);
  for (const invalid of ['', '  ', null, 42, { url: 'https://example.test' }]) {
    assert.throws(() => parseSurveyDocument(JSON.stringify({ ...definition, formesquisseDestinationId: invalid })),
      /identifiant texte non vide/);
  }
});
