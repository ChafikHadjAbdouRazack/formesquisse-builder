import assert from 'node:assert/strict';
import { test } from 'vitest';
import { describeChange } from '../dist/editor-extensions.js';
import { parseSurveyDocument } from '../dist/survey-document.js';

const parse = (...pages) => parseSurveyDocument(JSON.stringify({
  pages: pages.map((elements, index) => ({ name: 'p' + index, elements })),
}));
const field = { name: 'contact', type: 'text' };

for (const source of ['import', 'json', 'undo', 'redo']) {
  test(source + ' retrouve la question malgré la renumérotation et contrôle les propriétés supprimées', () => {
    const before = parse([{ ...field, isRequired: true }], []);
    const after = parse([{ name: 'autre', type: 'text' }], [{ type: 'panel', name: 'bloc', elements: [field] }]);
    const changes = describeChange(before, after, source).filter(({ target }) => target.properties.name === field.name);
    assert.deepEqual(changes.map(({ kind, property }) => property ?? kind), ['move', 'isRequired']);
    assert.equal(changes[0].previous.pageIndex, 0);
    assert.equal(changes[0].target.pageIndex, 1);
    assert.deepEqual(changes[0].target.panels, ['bloc']);
  });
}

test('un changement de type et les ajouts dans les panneaux dynamiques passent par la politique', () => {
  const panel = (name) => ({ name, type: 'paneldynamic', templateElements: [field] });
  const before = parse([field, panel('a')]);
  const after = parse([{ ...field, type: 'boolean' }, panel('a'), panel('b')]);
  const additions = describeChange(before, after, 'json').filter(({ kind }) => kind === 'add');
  assert.deepEqual(additions.map(({ target }) => target.properties.type), ['boolean', 'paneldynamic', 'text']);
  assert.deepEqual(additions.at(-1).target.panels, ['b']);
});
