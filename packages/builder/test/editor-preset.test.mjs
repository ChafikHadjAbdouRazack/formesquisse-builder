import assert from 'node:assert/strict';
import { test } from 'vitest';
import { configurationFromPreset, createFormesquissePreset, parseFormesquissePreset } from '../dist/editor-preset.js';

const author = createFormesquissePreset();

test('un préréglage conserve les options et accepte une palette vide', () => {
  const preset = { ...author, locale: 'en', compact: true, paletteTypes: [], previewNavigation: 'form' };
  assert.deepEqual(parseFormesquissePreset(JSON.stringify(preset)), preset);
  const config = configurationFromPreset(preset);
  assert.equal(config.palette.compact, true);
  assert.equal(config.preview.pageNavigation, 'form');
  assert.deepEqual(config.paletteTypes, []);
});

test('refuse les versions, valeurs et champs étrangers au contrat', () => {
  for (const patch of [{ version: 2 }, { name: ' ' }, { locale: 'xx' }, { tabs: [] }, { tabs: ['json', 'json'] },
    { paletteTypes: ['inconnu'] }, { designerProperties: ['script'] }, { compact: 1 }, { readOnly: undefined },
    { properties: 'none' }, { extensions: {} }, { pages: [] }]) {
    assert.throws(() => parseFormesquissePreset(JSON.stringify({ ...author, ...patch })));
  }
});

test('un auteur ne lève pas les restrictions de l’hôte', () => {
  const host = {
    readOnly: true, tabs: ['designer'], paletteTypes: ['text'], designerProperties: ['name'],
    extensions: { validate: () => 'Refus' }, designer: { palette: 'hidden' },
  };
  const config = configurationFromPreset(author, host);
  assert.equal(config.readOnly, true);
  assert.equal(config.extensions, host.extensions);
  assert.equal(config.designer.palette, 'hidden');
  for (const key of ['tabs', 'paletteTypes', 'designerProperties']) assert.deepEqual(config[key], host[key]);
});
