import { test, expect } from 'vitest';
import { duplicatePage } from '../dist/page-actions.js';
import { parseSurveyDocument, toSurveySchema } from '../dist/survey-document.js';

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
