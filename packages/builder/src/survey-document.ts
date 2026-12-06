import { getChoiceValue, getSurveyText, isChoiceQuestion, isEditableQuestion, isSurveyObject } from './question-types.js';
import type { SurveyElement, SurveyObject } from './question-types.js';

export interface QuestionEntry {
  id: number;
  definition: SurveyElement;
  nextChoiceNumber: number;
}

export interface Page {
  id: number;
  properties: SurveyObject;
  elements: QuestionEntry[];
  elementsKey?: ElementsKey;
}

type ElementsKey = 'elements' | 'questions';

export interface SurveyDraft {
  properties: SurveyObject;
  pages: Page[];
  singlePage?: ElementsKey;
}

export const emptyDraft: SurveyDraft = {
  properties: { locale: 'fr', showQuestionNumbers: 'off' },
  pages: [{ id: 1, properties: { name: 'page1', title: 'Page 1' }, elements: [], elementsKey: 'elements' }],
};

export class SurveyImportError extends Error {
  constructor(message: string, readonly kind: 'syntax' | 'structure' = 'structure') {
    super(message);
  }
}

export function getPageTitle({ properties, id }: Page) {
  return getSurveyText(properties.title).trim() || getSurveyText(properties.name) || `Page ${id}`;
}

function getElementList(object: SurveyObject, location: string) {
  const { elements, questions, ...properties } = object;
  if (elements !== undefined && questions !== undefined) {
    throw new SurveyImportError(`${location} contient à la fois « elements » et « questions ». Conservez une seule liste.`);
  }
  const key: ElementsKey | undefined = elements !== undefined ? 'elements' : questions !== undefined ? 'questions' : undefined;
  return { key, value: elements ?? questions, properties };
}

function readElements(value: unknown, location: string, names: Set<string>): SurveyElement[] {
  if (!Array.isArray(value)) throw new SurveyImportError(`${location} doit contenir une liste d’éléments.`);

  return value.map((element: unknown, index) => {
    const label = `${location}, élément ${index + 1}`;
    if (!isSurveyObject(element) || typeof element.type !== 'string' || !element.type.trim()) {
      throw new SurveyImportError(`${label} doit être un objet avec un type SurveyJS.`);
    }

    const { type, name } = element;
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
      throw new SurveyImportError(`${label} doit avoir un nom technique non vide si le nom est renseigné.`);
    }
    if (name) {
      const normalized = name.trim().toLowerCase();
      if (names.has(normalized)) throw new SurveyImportError(`Le nom technique « ${name} » est utilisé plusieurs fois.`);
      names.add(normalized);
    }
    if (type === 'panel') {
      const children = getElementList(element, label);
      if (children.key) readElements(children.value, label, names);
    }
    return element as SurveyElement;
  });
}

export function getElementNames(element: SurveyElement): string[] {
  const names = [element.name, element.valueName].filter((name): name is string => typeof name === 'string' && name.length > 0);
  if (element.type === 'panel') {
    const children = element.elements ?? element.questions;
    if (Array.isArray(children)) names.push(...(children as SurveyElement[]).flatMap(getElementNames));
  }
  return names;
}

export function createQuestionEntry(id: number, definition: SurveyElement): QuestionEntry {
  let nextChoiceNumber = 1;
  if (isEditableQuestion(definition) && isChoiceQuestion(definition)) {
    for (const choice of definition.choices ?? []) {
      const number = /^option_(\d{1,9})$/.exec(String(getChoiceValue(choice)))?.[1];
      if (number) nextChoiceNumber = Math.max(nextChoiceNumber, Number(number) + 1);
    }
  }
  return { id, definition, nextChoiceNumber };
}

export function parseSurveyDocument(text: string): SurveyDraft {
  let json: unknown;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    const location = error instanceof SyntaxError
      ? /\bline (\d+) column (\d+)(?:\)| of the JSON data)$/.exec(error.message)
      : null;
    const detail = location
      ? `Ligne ${location[1]}, colonne ${location[2]}.`
      : 'Vérifiez les guillemets, les virgules et la fermeture des objets ou des listes.';
    throw new SurveyImportError(`JSON invalide. ${detail}`, 'syntax');
  }

  if (!isSurveyObject(json)) throw new SurveyImportError('Le formulaire doit être un objet JSON SurveyJS.');

  const { pages, ...form } = json;
  const rootElements = getElementList(form, 'Le formulaire');
  if ((pages === undefined) === (rootElements.key === undefined)) {
    throw new SurveyImportError('Le formulaire doit définir une liste « pages » ou une liste « elements » (alias « questions ») à la racine.');
  }
  if (pages !== undefined && (!Array.isArray(pages) || pages.length === 0)) {
    throw new SurveyImportError('La liste « pages » doit contenir au moins une page.');
  }

  const names = new Set<string>();
  let nextId = 1;
  const rawPages: unknown[] = Array.isArray(pages) ? pages : [{ [rootElements.key!]: rootElements.value }];
  const entries = rawPages.map((rawPage, index) => {
    const id = index + 1;
    if (!isSurveyObject(rawPage)) throw new SurveyImportError(`La page ${id} doit être un objet JSON.`);
    const list = getElementList(rawPage, `La page ${id}`);
    const definitions = list.key ? readElements(list.value, `La page ${id}`, names) : [];
    return {
      id,
      properties: list.properties,
      elements: definitions.map((definition) => createQuestionEntry(nextId++, definition)),
      elementsKey: list.key,
    };
  });

  return { properties: rootElements.properties, pages: entries, singlePage: rootElements.key };
}

export function describeSurveyDocument({ pages }: SurveyDraft) {
  const elements = pages.flatMap((page) => page.elements);
  return {
    pages: pages.length,
    elements: elements.length,
    readOnly: elements.filter(({ definition }) => !isEditableQuestion(definition)).length,
  };
}

export function toSurveySchema({ properties, pages, singlePage }: SurveyDraft): SurveyObject {
  const [first] = pages;
  if (singlePage && pages.length === 1 && Object.keys(first.properties).length === 0) {
    return { ...properties, [singlePage]: first.elements.map(({ definition }) => definition) };
  }

  return {
    ...properties,
    pages: pages.map((page) => page.elementsKey || page.elements.length > 0
      ? { ...page.properties, [page.elementsKey ?? 'elements']: page.elements.map(({ definition }) => definition) }
      : page.properties),
  };
}
