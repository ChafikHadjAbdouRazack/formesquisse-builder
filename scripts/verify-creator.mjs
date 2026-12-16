import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [installation, schemaPath, themePath, builder] = process.argv.slice(2);
if (!installation || !schemaPath || !themePath) {
  throw new Error('Usage : node scripts/verify-creator.mjs dossier-creator formulaire-surveyjs.json theme.json [dossier-builder]');
}

const dist = builder ? pathToFileURL(resolve(builder, 'node_modules/formesquisse-builder/dist') + '/')
  : new URL('../packages/builder/dist/', import.meta.url);
const { parseFormesquisseDocument } = await import(new URL('index.js', dist));
const { createPreviewSurveyModel } = await import(new URL('survey-view.js', dist));

// Use the same SurveyJS instance as Creator, isolated from the published Builder.
const require = createRequire(resolve(installation, 'package.json'));
const { ComponentCollection, Serializer, surveyLocalization, Model } = require('survey-core');
require('survey-core/survey.i18n');
const { SurveyCreator } = require('survey-creator-react');
surveyLocalization.defaultLocale = 'en';
Serializer.addProperty('survey', { name: 'referenceExterne' });
ComponentCollection.Instance.add({ name: 'code-dossier-externe', questionJSON: { type: 'text' } });

const schema = JSON.parse(await readFile(schemaPath, 'utf8'));
const theme = JSON.parse(await readFile(themePath, 'utf8'));
const creator = new SurveyCreator({ showThemeTab: true, previewAllowSelectLanguage: true });
creator.JSON = structuredClone(schema);
creator.theme = structuredClone(theme);
assert.deepEqual(creator.JSON, schema);
assert.deepEqual(creator.theme, theme);
const restored = parseFormesquisseDocument(JSON.stringify({ ...creator.JSON, formesquisseTheme: creator.theme }));

for (const locale of ['fr', 'en']) {
  for (const profil of ['individuel', 'groupe']) {
    const answers = { profil, nom: 'Amina', ...(profil === 'groupe' ? { organisation: 'Atelier' } : {}) };
    const survey = new Model(creator.JSON);
    survey.applyTheme(creator.theme);
    assert.ok(survey.getQuestionByName('dossier'));
    for (const model of [survey, createPreviewSurveyModel(restored)]) {
      model.locale = locale;
      assert.equal(model.themeVariables['--sjs2-color-project-brand-600'], '#7c3aed');
      assert.equal(model.getQuestionByName('nom').title, locale === 'fr' ? 'Nom du contact' : 'Full name');
      model.data = { profil };
      assert.equal(profil === 'groupe' ? model.nextPage() : model.tryComplete(), false);
      assert.ok(model.getQuestionByName('nom').errors.length);
      model.data = structuredClone(answers);
      assert.equal(model.visiblePages.length, profil === 'groupe' ? 2 : 1);
      if (profil === 'groupe') assert.equal(model.nextPage(), true);
      assert.equal(model.tryComplete(), true);
      assert.deepEqual(model.data, answers);
      assert.equal(model.completedHtml, schema.completedHtml[locale === 'fr' ? 'fr' : 'default']);
      model.dispose();
    }
    console.log(`Creator → Builder · ${locale} · ${profil} · OK`);
  }
}
creator.dispose();
