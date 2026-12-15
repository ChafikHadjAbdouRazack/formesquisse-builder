import { test, expect } from 'vitest';
import { duplicatePage } from '../dist/page-actions.js';
import { parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';
import { getAffectedPreservedExpressions, inspectPreservedExpressions } from '../dist/survey-expressions.js';

test('copie les références de page, les alias, les panneaux et les occurrences sans réécrire les constantes', () => {
  const document = { pages: [{ name: 'initiale', elements: [
    { type: 'panel', name: 'contact', elements: [
      { type: 'text', name: 'detail', visibleIf: "{statut} = '{statut}' and {autre} notempty", title: { fr: 'Pour {statut}' } },
      { type: 'radiogroup', name: 'statut', choices: ['{statut}'], valueName: 'profil' },
      { type: 'dropdown', name: 'bis', choicesFromQuestion: 'statut', choicesByUrl: { valueName: 'profil' } },
    ] },
    { type: 'paneldynamic', name: 'contacts', templateElements: [
      { type: 'text', name: 'nom', visibleIf: '{panel.actif} and {profil} notempty' },
    ] },
  ] }] };
  const draft = parseSurveyDocument(JSON.stringify(document));
  let counter = 10;
  const page = duplicatePage(draft.pages[0], 2, 'page2', 'Suite', kind => ({ id: ++counter, name: kind + counter }));
  const result = toSurveySchema({ ...draft, pages: [...draft.pages, page] });
  expect(result.pages[0]).toEqual(document.pages[0]);
  const [panel, dynamic] = result.pages[1].elements;
  const [detail, choice, other] = panel.elements;
  expect(detail.visibleIf).toBe("{question13} = '{statut}' and {autre} notempty");
  expect(detail.title.fr).toBe('Pour {question13}');
  expect(choice.choices).toEqual(['{statut}']);
  expect(other.choicesFromQuestion).toBe(choice.name);
  expect(other.choicesByUrl.valueName).toBe('profil');
  expect(dynamic.templateElements[0]).toMatchObject({ name: 'nom', visibleIf: '{panel.actif} and {question13} notempty' });
  expect(() => parseSurveyDocument(JSON.stringify(result))).not.toThrow();
});

test('copie les URL liées aux réponses locales et conserve les autres champs et extensions', () => {
  const metadata = { title: '{ville}', text: '{ville}', expression: '{ville}', choicesByUrl: { url: '{ville}' } };
  const draft = parseSurveyDocument(JSON.stringify({ pages: [
    { elements: [{ type: 'text', name: 'pays' }] },
    { elements: [
      { type: 'text', name: 'ville', valueName: 'commune', metadata },
      { type: 'matrixdropdown', name: 'sites', columns: [
        { name: 'salle', choicesByUrl: { url: '/s?lieu={COMMUNE}&pays={pays}', valueName: 'ville' } },
      ] },
      { type: 'paneldynamic', name: 'groupe', templateElements: [
        { type: 'text', name: 'code' },
        { type: 'dropdown', name: 'salle', choicesByUrl: { url: '/s?code={panel.code}&lieu={ville}' } },
      ] },
    ] },
  ] }));
  const source = draft.pages[1];
  let id = 10;
  const copy = duplicatePage(source, 3, 'copie', 'Copie', kind => ({ id: ++id, name: kind + id }));
  const [city, matrix, panel] = copy.elements;
  expect(city.definition.metadata).toEqual(metadata);
  expect(matrix.definition.columns[0].choicesByUrl).toEqual({ url: '/s?lieu={question11}&pays={pays}', valueName: 'ville' });
  expect(panel.elements[1].definition.choicesByUrl.url).toBe('/s?code={panel.code}&lieu={question11}');
  const expressions = inspectPreservedExpressions(draft, new Map());
  expect(getAffectedPreservedExpressions(expressions, [source.elements[0].definition])).toEqual([
    'sites (columns[1].choicesByUrl.url)', 'groupe › salle (choicesByUrl.url)',
  ]);
  expect(getAffectedPreservedExpressions(expressions, [source.elements[2].elements[0].definition])).toEqual([
    'groupe › salle (choicesByUrl.url)',
  ]);
});
