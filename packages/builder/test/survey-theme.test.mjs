import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Model } from 'survey-core';
import { test } from 'vitest';
import { parseFormesquisseDocument, parseFormesquisseTheme } from '../dist/index.js';
import { getRenderableTheme } from '../dist/survey-theme.js';

test('loads the independent theme and preserves it in an exported form', () => {
  const text = readFileSync('docs/exemples/theme-atelier.json', 'utf8');
  const theme = parseFormesquisseTheme('\uFEFF' + text);
  assert.deepEqual(theme, JSON.parse(text));
  const document = {
    elements: [{ type: 'text', name: 'nom' }],
    formesquisseTheme: theme,
    referenceExterne: 'ATELIER-01',
  };
  assert.deepEqual(parseFormesquisseDocument(JSON.stringify(document)), document);
});

test('reports malformed JSON and rejects a survey or invalid theme settings', () => {
  assert.throws(() => parseFormesquisseTheme('{'), { kind: 'syntax' });
  assert.throws(() => parseFormesquisseTheme('{"elements":[]}'), /objet de thème SurveyJS/);
  assert.throws(() => parseFormesquisseTheme('{"cssVariables":{"--sjs2-base-unit-spacing":3}}'), /cssVariables/);
  assert.throws(() => parseFormesquisseTheme('{"header":{"height":"grand"}}'), /header/);
});

test('keeps additional JSON data and applies only appearance settings to SurveyJS', () => {
  const original = {
    themeName: 'atelier', colorPalette: 'light', referenceExterne: 'CHARTE-01', title: 'Titre de la charte',
    cssVariables: { '--sjs2-color-project-brand-600': '#7c3aed' },
    header: { height: 180, referenceExterne: 'EN-TETE-01' },
  };
  const parsed = parseFormesquisseTheme(JSON.stringify(original));
  assert.deepEqual(parsed, original);

  const renderable = getRenderableTheme(parsed);
  assert.deepEqual(renderable.header, { height: 180 });
  assert.equal(renderable.referenceExterne, undefined);
  const model = new Model({ title: 'Formulaire de contact' });
  model.applyTheme(renderable);
  assert.equal(model.title, 'Formulaire de contact');
  assert.equal(model.themeVariables['--sjs2-color-project-brand-600'], '#7c3aed');
  assert.deepEqual(parsed, original);
  assert.equal(getRenderableTheme({ cssVariables: [] }), undefined);
});
