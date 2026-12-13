import { formatEditorMessage } from './editor-message.js';
import type { TranslateEditorMessage } from './editor-message.js';
import {
  getChoiceValue, getSurveyText, isChoiceQuestion, isEditableChoiceList, isEditableQuestion, isMatrixQuestion, isSurveyObject,
} from './question-types.js';
import type { MatrixQuestion } from './question-types.js';
import type { SurveyElement, SurveyObject } from './question-types.js';

export const surveyDestinationKey = 'formesquisseDestinationId';

export interface FormesquisseDestination {
  id: string;
  label: string;
  disabled?: boolean;
}

export function isAvailableDestination(id: unknown, destinations: readonly FormesquisseDestination[]) {
  if (typeof id !== 'string' || !id.trim()) return false;
  const matches = destinations.filter(destination => destination.id === id);
  return matches.length === 1 && !matches[0].disabled;
}

export const surveyThemeKey = 'formesquisseTheme';
export const surveyLocalesKey = 'formesquisseLocales';

export function splitSurveyDocument(document: SurveyObject) {
  const { [surveyThemeKey]: theme, [surveyLocalesKey]: _locales, [surveyDestinationKey]: _destination, ...definition } = document;
  return { definition, theme };
}

export interface ElementEntry {
  id: number;
  definition: SurveyElement;
  nextOptionNumber: number;
}

interface ElementContainer {
  id: number;
  elements: ElementEntry[];
}

export interface Page extends ElementContainer {
  properties: SurveyObject;
  elementsKey?: ElementsKey;
}

export interface PanelEntry extends ElementEntry, ElementContainer {
  elementsKey?: ElementsKey | 'templateElements';
}

export type Container = Page | PanelEntry;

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

function getElementList(object: SurveyObject, location: string, t: TranslateEditorMessage) {
  const { elements, questions, ...properties } = object;
  if (elements !== undefined && questions !== undefined) {
    throw new SurveyImportError(t('{0} contient à la fois « elements » et « questions ». Conservez une seule liste.', location));
  }
  const key: ElementsKey | undefined = elements !== undefined ? 'elements' : questions !== undefined ? 'questions' : undefined;
  return { key, value: elements ?? questions, properties };
}

export function isPanel(entry: ElementEntry | Page): entry is PanelEntry {
  return 'definition' in entry && 'elements' in entry;
}

export function isDynamicPanel(entry: ElementEntry | Page): entry is PanelEntry & { definition: { type: 'paneldynamic' } } {
  return isPanel(entry) && entry.definition.type === 'paneldynamic';
}

export function getElementNames({ name, valueName }: SurveyElement): string[] {
  return [name, valueName].filter((value): value is string => typeof value === 'string' && value.length > 0);
}

function getMatrixMemberValues(question: MatrixQuestion) {
  const rows = question.type === 'matrixdynamic' ? [] : question.rows?.map(getChoiceValue) ?? [];
  if (question.type === 'matrix') return [...rows, ...(question.columns?.map(getChoiceValue) ?? [])];

  const choices = [question.choices, ...(question.columns?.map((column) => column.choices) ?? [])]
    .flatMap((items) => isEditableChoiceList(items) ? items?.map(getChoiceValue) ?? [] : []);
  return [...rows, ...(question.columns?.map(({ name }) => name.trim()) ?? []), ...choices];
}

export function createElementEntry(id: number, definition: SurveyElement): ElementEntry {
  let nextOptionNumber = 1;
  if (isEditableQuestion(definition)) {
    const isTextGroup = definition.type === 'multipletext';
    const isMatrix = isMatrixQuestion(definition);
    const values = isTextGroup ? definition.items?.map(({ name }) => name)
      : isChoiceQuestion(definition) ? definition.choices?.map(getChoiceValue)
      : isMatrix ? getMatrixMemberValues(definition) : undefined;
    const generatedName = isTextGroup ? /^champ_(\d{1,9})$/i
      : isMatrix ? /^(?:option|ligne|colonne)_(\d{1,12})$/i : /^option_(\d{1,9})$/;

    for (const value of values ?? []) {
      const number = generatedName.exec(String(value))?.[1];
      if (number) nextOptionNumber = Math.max(nextOptionNumber, Number(number) + 1);
    }
  }
  return { id, definition, nextOptionNumber };
}

export function parseSurveyJson(text: string, t = formatEditorMessage): unknown {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    const location = error instanceof SyntaxError
      ? /\bline (\d+) column (\d+)(?:\)| of the JSON data)$/.exec(error.message)
      : null;
    const detail = location
      ? t('Ligne {0}, colonne {1}.', location[1], location[2])
      : t('Vérifiez les guillemets, les virgules et la fermeture des objets ou des listes.');
    throw new SurveyImportError(t('JSON invalide. {0}', detail), 'syntax');
  }
}

export function parseSurveyDocument(text: string, t = formatEditorMessage): SurveyDraft {
  const json = parseSurveyJson(text, t);
  if (!isSurveyObject(json)) throw new SurveyImportError(t('Le formulaire doit être un objet JSON SurveyJS.'));

  const destination = json[surveyDestinationKey];
  if (destination !== undefined && (typeof destination !== 'string' || !destination.trim())) {
    throw new SurveyImportError(t('La destination des réponses doit être un identifiant texte non vide.'));
  }
  const { pages, ...form } = json;
  const rootElements = getElementList(form, t('Le formulaire'), t);
  if ((pages === undefined) === (rootElements.key === undefined)) {
    throw new SurveyImportError(t('Le formulaire doit définir une liste « pages » ou une liste « elements » (alias « questions ») à la racine.'));
  }
  if (pages !== undefined && (!Array.isArray(pages) || pages.length === 0)) {
    throw new SurveyImportError(t('La liste « pages » doit contenir au moins une page.'));
  }

  const names = new Set<string>();
  let nextId = 1;

  function readElements(value: unknown, location: string, namesInScope: Set<string>): ElementEntry[] {
    if (!Array.isArray(value)) throw new SurveyImportError(t('{0} doit contenir une liste d’éléments.', location));

    return value.map((element: unknown, index) => {
      const label = t('{0}, élément {1}', location, index + 1);
      if (!isSurveyObject(element) || typeof element.type !== 'string' || !element.type.trim()) {
        throw new SurveyImportError(t('{0} doit être un objet avec un type SurveyJS.', label));
      }

      const { type, name } = element;
      if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
        throw new SurveyImportError(t('{0} doit avoir un nom technique non vide si le nom est renseigné.', label));
      }
      if (name) {
        const normalized = name.trim().toLowerCase();
        if (namesInScope.has(normalized)) throw new SurveyImportError(t('Le nom technique « {0} » est utilisé plusieurs fois.', name));
        namesInScope.add(normalized);
      }

      const id = nextId++;
      if (type === 'paneldynamic') {
        const { templateElements, questions, ...definition } = element;
        const list = templateElements !== undefined ? 'templateElements' : questions !== undefined ? 'questions' : undefined;
        if (templateElements !== undefined && questions !== undefined) return createElementEntry(id, element as SurveyElement);

        try {
          const panel: PanelEntry = {
            ...createElementEntry(id, definition as SurveyElement),
            elements: list ? readElements(element[list], t('{0}, modèle du panneau', label), new Set()) : [],
            elementsKey: list,
          };
          return panel;
        } catch (error) {
          // Older drafts could contain an opaque template. Keep it intact if it cannot be edited safely.
          if (!(error instanceof SurveyImportError)) throw error;
          nextId = id + 1;
          return createElementEntry(id, element as SurveyElement);
        }
      }
      if (type !== 'panel') return createElementEntry(id, element as SurveyElement);

      const children = getElementList(element, label, t);
      const panel: PanelEntry = {
        ...createElementEntry(id, children.properties as SurveyElement),
        elements: children.key ? readElements(children.value, label, namesInScope) : [],
        elementsKey: children.key,
      };
      return panel;
    });
  }

  const rawPages: unknown[] = Array.isArray(pages) ? pages : [{ [rootElements.key!]: rootElements.value }];
  const entries = rawPages.map((rawPage, index) => {
    const id = index + 1;
    if (!isSurveyObject(rawPage)) throw new SurveyImportError(t('La page {0} doit être un objet JSON.', id));
    const list = getElementList(rawPage, t('La page {0}', id), t);
    return {
      id,
      properties: list.properties,
      elements: list.key ? readElements(list.value, t('La page {0}', id), names) : [],
      elementsKey: list.key,
    };
  });

  return { properties: rootElements.properties, pages: entries, singlePage: rootElements.key };
}

export function describeSurveyDocument({ pages }: SurveyDraft) {
  const counts = { pages: pages.length, elements: 0, readOnly: 0 };

  function count({ elements }: Container) {
    for (const entry of elements) {
      counts.elements += 1;
      if (isPanel(entry)) count(entry);
      else if (!isEditableQuestion(entry.definition)) counts.readOnly += 1;
    }
  }

  pages.forEach(count);
  return counts;
}

function withElementList(properties: SurveyObject, container: Container): SurveyObject {
  const { elements, elementsKey } = container;
  if (!elementsKey && elements.length === 0) return properties;
  const key = elementsKey ?? (isDynamicPanel(container) ? 'templateElements' : 'elements');
  return {
    ...properties,
    [key]: elements.map((entry) => isPanel(entry)
      ? withElementList(entry.definition, entry)
      : entry.definition),
  };
}

export function toSurveySchema({ properties, pages, singlePage }: SurveyDraft): SurveyObject {
  const [first] = pages;
  if (singlePage && pages.length === 1 && Object.keys(first.properties).length === 0) {
    return withElementList(properties, first);
  }

  return {
    ...properties,
    pages: pages.map((page) => withElementList(page.properties, page)),
  };
}
