import { settings, surveyLocalization } from 'survey-core';
import {
  getChoiceValue, getQuestionTitle, isChoiceQuestion, isEditableChoiceList, isEditableQuestion, isRangeQuestion, isSurveyObject,
  supportsTextValidators,
} from './question-types.js';
import type { Choice, SurveyObject } from './question-types.js';
import { getPageTitle, isPanel, surveyLocalesKey } from './survey-document.js';
import type { ElementEntry, SurveyDraft } from './survey-document.js';
import { getContainerPath, getSurveyLayout, mapSurveyContainers } from './survey-layout.js';

export const fallbackLocale = 'default';

type Path = (string | number)[];

export interface TranslationField {
  id: string;
  label: string;
  owner: SurveyObject;
  path: Path;
  value: unknown;
  implicit?: string;
  choice?: Choice;
}

export interface TranslationGroup {
  id: string;
  label: string;
  fields: TranslationField[];
}

export interface TranslationUpdate {
  field: TranslationField;
  locale: string;
  text: string;
}

const languageNames = new Intl.DisplayNames(['fr'], { type: 'language' });

export function isSurveyLocale(code: unknown): code is string {
  return typeof code === 'string' && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(code) && code.toLowerCase() !== fallbackLocale;
}

export function localeLabel(code: string) {
  let name: string | undefined;
  try {
    name = languageNames.of(code);
  } catch {
    return code;
  }
  if (!name || name.toLowerCase() === code.toLowerCase()) return code;
  return `${name.charAt(0).toLocaleUpperCase('fr')}${name.slice(1)} (${code})`;
}

export function getOpeningLocale(properties: SurveyObject) {
  return isSurveyLocale(properties.locale) ? properties.locale : surveyLocalization.defaultLocale || 'en';
}

function getConfiguredLocales(draft: SurveyDraft) {
  const value = draft.properties[surveyLocalesKey];
  return Array.isArray(value) ? value.filter(isSurveyLocale) : [];
}

export function getSurveyLocales(draft: SurveyDraft, fields: readonly TranslationField[]) {
  const locales = new Set([getOpeningLocale(draft.properties), ...getConfiguredLocales(draft)]);
  for (const { value } of fields) {
    if (!isSurveyObject(value)) continue;
    for (const [code, text] of Object.entries(value)) {
      if (isSurveyLocale(code) && typeof text === 'string') locales.add(code);
    }
  }
  return [...locales];
}

export function configureSurveyLocales(draft: SurveyDraft, add: readonly string[], remove?: string) {
  const previous = getConfiguredLocales(draft);
  const next = [...new Set([...previous, ...add])].filter((code) => code !== remove);
  if (next.length === previous.length && next.every((code, index) => code === previous[index])) return draft;
  const properties = { ...draft.properties };
  if (next.length) properties[surveyLocalesKey] = next;
  else delete properties[surveyLocalesKey];
  return { ...draft, properties };
}

function translationId(path: Path) {
  return '/' + path.map((part) => String(part).replaceAll('~', '~0').replaceAll('/', '~1')).join('/');
}

function elementKey(entry: ElementEntry) {
  return entry.definition.name ? ['nom', entry.definition.name] : ['position', entry.id];
}

function isTranslatable(value: unknown) {
  if (value === undefined || typeof value === 'string') return true;
  if (!isSurveyObject(value)) return false;
  const entries = Object.entries(value);
  return entries.length === 0 || entries.some(([key, text]) => (
    (key === fallbackLocale || isSurveyLocale(key)) && typeof text === 'string'
  ));
}

export function canTranslate(field: TranslationField, locale: string) {
  return !isSurveyObject(field.value) || !Object.hasOwn(field.value, locale) || typeof field.value[locale] === 'string';
}

export function getTranslationText(value: unknown, locale: string) {
  if (typeof value === 'string' && locale === fallbackLocale) return value;
  if (isSurveyObject(value) && Object.hasOwn(value, locale) && typeof value[locale] === 'string') return value[locale];
  return '';
}

export function getTranslationGroups(draft: SurveyDraft, elements = getSurveyLayout(draft.pages).elements) {
  const groups: TranslationGroup[] = [];

  function group(owner: SurveyObject, key: Path, label: string) {
    const fields: TranslationField[] = [];
    groups.push({ id: translationId(key), label, fields });

    function add(label: string, value: unknown, path: Path, identity = path, implicit?: string, choice?: Choice) {
      if (isTranslatable(value)) fields.push({ id: translationId([...key, ...identity]), label, owner, path, value, implicit, choice });
    }

    function property(key: string, label: string) {
      add(label, owner[key], [key]);
    }

    function choices(list: unknown, listKey: Path, label: string, identity = listKey) {
      if (!isEditableChoiceList(list) || !list) return;
      list.forEach((choice, index) => {
        const value = String(getChoiceValue(choice));
        const separator = settings.itemValueSeparator;
        const splitAt = separator ? value.indexOf(separator) : -1;
        const implicit = splitAt < 0 ? value : value.slice(splitAt + separator.length) || value.slice(0, splitAt);
        const text = isSurveyObject(choice) ? choice.text : undefined;
        add(`${label} · ${value}`, text, [...listKey, index], [...identity, value], implicit, choice);
      });
    }

    return { add, property, choices };
  }

  const form = group(draft.properties, ['formulaire'], 'Formulaire');
  form.property('title', 'Titre du formulaire');
  form.property('description', 'Description du formulaire');
  form.property('startSurveyText', 'Bouton Démarrer');
  form.property('pagePrevText', 'Bouton Précédent');
  form.property('pageNextText', 'Bouton Suivant');
  form.property('completeText', 'Bouton Terminer');

  if (!draft.singlePage) {
    const pageNames = new Map<unknown, number>();
    for (const { properties: { name } } of draft.pages) pageNames.set(name, (pageNames.get(name) ?? 0) + 1);
    draft.pages.forEach((page, index) => {
      const { properties, properties: { name } } = page;
      const key = typeof name === 'string' && name && pageNames.get(name) === 1 ? ['nom', name] : ['position', index + 1];
      const texts = group(properties, ['pages', ...key], `Page ${index + 1} · ${getPageTitle(page)}`);
      texts.property('title', 'Titre de la page');
      texts.property('description', 'Description de la page');
      texts.property('requiredErrorText', 'Message pour une réponse manquante');
    });
  }

  for (const { entry, parent } of elements) {
    const question = entry.definition;
    const panel = isPanel(entry);
    const editable = isEditableQuestion(question);
    if (!panel && !editable) continue;
    const scope = parent.templates.flatMap((template) => ['modele', ...elementKey(template)]);
    const { property, choices, add } = group(question, ['elements', ...scope, ...elementKey(entry)],
      `${getContainerPath(parent)} › ${getQuestionTitle(question)}${question.name ? ` (${question.name})` : ''}`);
    property('title', panel ? 'Titre du panneau' : 'Libellé de la question');
    property('description', panel ? 'Description du panneau' : 'Texte d’aide');
    property('requiredErrorText', 'Message pour une réponse manquante');
    if (!editable) continue;

    if (isChoiceQuestion(question) || question.type === 'matrixdropdown' || question.type === 'matrixdynamic') {
      choices(question.choices, ['choices'], 'Option');
    }
    if (question.type === 'matrix' || question.type === 'matrixdropdown') choices(question.rows, ['rows'], 'Ligne');
    if (question.type === 'matrix') choices(question.columns, ['columns'], 'Colonne');
    if (question.type === 'matrixdropdown' || question.type === 'matrixdynamic') {
      question.columns?.forEach((column, index) => {
        const id = ['columns', column.name];
        add(`Colonne · ${column.name}`, column.title, ['columns', index, 'title'], [...id, 'title'], column.name);
        choices(column.choices, ['columns', index, 'choices'], `Option de ${column.name}`, [...id, 'choices']);
      });
    }
    if (question.type === 'rating') {
      const minimum = question.minRateDescription === undefined && question.mininumRateDescription !== undefined
        ? 'mininumRateDescription' : 'minRateDescription';
      const maximum = question.maxRateDescription === undefined && question.maximumRateDescription !== undefined
        ? 'maximumRateDescription' : 'maxRateDescription';
      property(minimum, 'Libellé de la note minimale');
      property(maximum, 'Libellé de la note maximale');
      choices(question.rateValues, ['rateValues'], 'Note');
    }
    if (question.type === 'multipletext') {
      question.items?.forEach((item, index) => {
        const placeholder = item.placeholder === undefined && item.placeHolder !== undefined ? 'placeHolder' : 'placeholder';
        add(`Libellé · ${item.name}`, item.title, ['items', index, 'title'], ['items', item.name, 'title'], item.name);
        add(`Texte indicatif · ${item.name}`, item[placeholder], ['items', index, placeholder], ['items', item.name, 'placeholder']);
      });
    }
    if (question.type === 'text' || question.type === 'comment') {
      const placeholder = question.placeholder === undefined && question.placeHolder !== undefined ? 'placeHolder' : 'placeholder';
      add('Texte indicatif', question[placeholder], [placeholder], ['placeholder']);
    }
    if (isRangeQuestion(question)) {
      property('minErrorText', 'Message sous le minimum');
      property('maxErrorText', 'Message au-dessus du maximum');
    }
    if (supportsTextValidators(question) && Array.isArray(question.validators)) {
      question.validators.forEach((validator: unknown, index) => {
        if (!isSurveyObject(validator) || typeof validator.type !== 'string' || !['text', 'regex', 'email'].includes(validator.type)) return;
        add(`Message de validation ${index + 1} · ${validator.type}`, validator.text,
          ['validators', index, 'text'], ['validators', index + 1, validator.type, 'text']);
      });
    }
  }

  return groups.filter(({ fields }) => fields.length > 0);
}

function replaceText(field: TranslationField, updates: readonly TranslationUpdate[]) {
  const { value } = field;
  const translations: SurveyObject = isSurveyObject(value) ? { ...value } : {};
  if (typeof value === 'string') translations[fallbackLocale] = value;
  if (value === undefined && field.choice !== undefined && field.implicit !== String(getChoiceValue(field.choice))) {
    // A compact SurveyJS option such as "code|Label" carries its original label in the value.
    translations[fallbackLocale] = field.implicit;
  }
  for (const { locale, text } of updates) {
    if (text === '') delete translations[locale];
    else translations[locale] = text;
  }
  const keys = Object.keys(translations);
  if (keys.length === 0) return undefined;
  if (!isSurveyObject(value) && keys.length === 1 && keys[0] === fallbackLocale) return translations[fallbackLocale];
  return translations;
}

export function updateSurveyTranslations(draft: SurveyDraft, updates: readonly TranslationUpdate[]) {
  const byField = new Map<TranslationField, TranslationUpdate[]>();
  for (const update of updates) {
    const { field, locale, text } = update;
    if (!canTranslate(field, locale) || text === getTranslationText(field.value, locale)) continue;
    const changes = byField.get(field) ?? [];
    changes.push(update);
    byField.set(field, changes);
  }
  if (!byField.size) return draft;

  const byOwner = new Map<SurveyObject, SurveyObject>();
  for (const [field, changes] of byField) {
    const { owner, path, choice } = field;
    const copy = byOwner.get(owner) ?? structuredClone(owner);
    byOwner.set(owner, copy);
    const parent = path.slice(0, -1).reduce<SurveyObject>((object, key) => object[key] as SurveyObject, copy);
    const key = path.at(-1)!;
    const text = replaceText(field, changes);
    if (choice !== undefined) {
      const item: SurveyObject = isSurveyObject(choice) ? { ...choice } : { value: choice };
      if (text === undefined) delete item.text;
      else item.text = text;
      parent[key] = item;
    } else if (text === undefined) delete parent[key];
    else parent[key] = text;
  }

  const pages = mapSurveyContainers(draft.pages, (container) => container.elements.map((entry) => {
    const updated = byOwner.get(entry.definition);
    return updated ? { ...entry, definition: updated as typeof entry.definition } : entry;
  })).map((page) => {
    const properties = byOwner.get(page.properties);
    return properties ? { ...page, properties } : page;
  });
  return { ...draft, properties: byOwner.get(draft.properties) ?? draft.properties, pages };
}
