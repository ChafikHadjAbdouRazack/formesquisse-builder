import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseFormesquisseDocument } from '../packages/builder/dist/index.js';
import { createPreviewSurveyModel } from '../packages/builder/dist/survey-view.js';

const [installation, schemaPath, themePath] = process.argv.slice(2);
if (!installation || !schemaPath || !themePath) {
  throw new Error('Usage : node scripts/verify-creator.mjs dossier-creator formulaire-surveyjs.json theme.json');
}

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
      assert.equal(model.tryComplete(), false);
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
