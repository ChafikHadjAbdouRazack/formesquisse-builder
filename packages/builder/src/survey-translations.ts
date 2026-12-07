import { formatEditorMessage } from './editor-message.js';
import type { TranslateEditorMessage } from './editor-message.js';
import { Serializer, settings, surveyLocalization } from 'survey-core';
import {
  fileMessages, getChoiceValue, getQuestionTitle, isEditableChoiceList, isSurveyObject,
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
  pageId?: number;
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

export function localeLabel(code: string, displayLocale = 'fr') {
  let name: string | undefined;
  try {
    const names = displayLocale === 'fr' ? languageNames : new Intl.DisplayNames([displayLocale], { type: 'language' });
    name = names.of(code);
  } catch {
    return code;
  }
  if (!name || name.toLowerCase() === code.toLowerCase()) return code;
  return `${name.charAt(0).toLocaleUpperCase(displayLocale)}${name.slice(1)} (${code})`;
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

const choiceTexts = {
  otherText: 'Libellé « Autre »',
  otherPlaceholder: 'Texte indicatif pour « Autre »',
  otherErrorText: 'Message pour une réponse « Autre » manquante',
  noneText: 'Libellé « Aucun »',
  refuseText: 'Libellé « Je préfère ne pas répondre »',
  dontKnowText: 'Libellé « Je ne sais pas »',
  selectAllText: 'Libellé « Tout sélectionner »',
  createCustomChoiceText: 'Libellé de création d’une option',
};

const questionTexts: Record<string, Record<string, string>> = {
  paneldynamic: {
    templateTitle: 'Titre du modèle', templateTitlePlaceholder: 'Titre indicatif du modèle',
    templateTabTitle: 'Titre de l’onglet du modèle', tabTitlePlaceholder: 'Titre indicatif de l’onglet',
    templateDescription: 'Description du modèle', noEntriesText: 'Message sans occurrence',
    keyDuplicationError: 'Message de doublon', confirmDeleteText: 'Confirmation de suppression',
    addPanelText: 'Bouton d’ajout d’une occurrence', removePanelText: 'Bouton de retrait d’une occurrence',
    prevPanelText: 'Bouton Occurrence précédente', nextPanelText: 'Bouton Occurrence suivante',
  },
  boolean: { label: 'Libellé du bouton', labelTrue: 'Libellé pour Oui', labelFalse: 'Libellé pour Non', requireTrueErrorText: 'Message si Oui est requis' },
  html: { html: 'Contenu HTML' },
  image: { imageLink: 'Adresse de l’image', altText: 'Texte alternatif' },
  expression: { format: 'Format du résultat' },
  filter: { searchPlaceholder: 'Texte indicatif de recherche' },
  file: fileMessages,
  signaturepad: { placeholderReadOnly: 'Texte indicatif en lecture seule' },
  matrixdynamic: {
    confirmDeleteText: 'Confirmation de suppression',
    addRowText: 'Bouton d’ajout d’une ligne', removeRowText: 'Bouton de retrait d’une ligne', noRowsText: 'Message sans ligne',
  },
  matrixdropdown: { totalText: 'Libellé du total' },
};

export function hasTranslationSource(field: TranslationField) {
  return Boolean(field.implicit || getTranslationText(field.value, fallbackLocale))
    || (isSurveyObject(field.value) && Object.keys(field.value).some((locale) =>
      isSurveyLocale(locale) && getTranslationText(field.value, locale) !== ''));
}

export function getTranslationGroups(
  draft: SurveyDraft,
  elements = getSurveyLayout(draft.pages).elements,
  translate: TranslateEditorMessage = formatEditorMessage,
) {
  const groups: TranslationGroup[] = [];
  const fieldIds = new Set<string>();

  function group(owner: SurveyObject, key: Path, label: string, pageId?: number) {
    const fields: TranslationField[] = [];
    groups.push({ id: translationId(key), label, fields, pageId });

    function add(label: string, value: unknown, path: Path, identity = path, implicit?: string, choice?: Choice) {
      if (!isTranslatable(value)) return;
      // Keep old CSV keys for the first occurrence. A form may have technical values such as 1 and "1".
      const baseId = translationId([...key, ...identity]);
      const id = fieldIds.has(baseId) ? translationId(['position', ...key, ...path]) : baseId;
      fieldIds.add(id);
      fields.push({ id, label, owner, path, value, implicit, choice });
    }

    function properties(object: SurveyObject, labels: Record<string, string>, path: Path = [], identity = path, context = '') {
      for (const [key, label] of Object.entries(labels)) add(translate(label) + context, object[key], [...path, key], [...identity, key]);
    }

    function choices(list: unknown, path: Path, label: string, identity = path, images = false) {
      if (!Array.isArray(list)) return;
      list.forEach((choice: unknown, index) => {
        if (!isEditableChoiceList([choice])) return;
        const item = choice as Choice;
        const value = String(getChoiceValue(item));
        const separator = settings.itemValueSeparator;
        const splitAt = separator ? value.indexOf(separator) : -1;
        const implicit = splitAt < 0 ? value : value.slice(splitAt + separator.length) || value.slice(0, splitAt);
        const object = isSurveyObject(item) ? item : undefined;
        add(translate('{0} · {1}', label, value), object?.text, [...path, index], [...identity, value], implicit, item);
        if (images && object) {
          add(translate('Image de l’option · {0}', value), object.imageLink, [...path, index, 'imageLink'], [...identity, value, 'imageLink']);
        }
      });
    }

    function validators(list: unknown, path: Path, identity = path, context = '') {
      if (!Array.isArray(list)) return;
      list.forEach((validator: unknown, index) => {
        if (!isSurveyObject(validator) || typeof validator.type !== 'string') return;
        if (validator.text === undefined && !Serializer.findProperty(`${validator.type}validator`, 'text')?.isLocalizable) return;
        add(translate('Message de validation {0} · {1}', index + 1, validator.type) + context, validator.text,
          [...path, index, 'text'], [...identity, index + 1, validator.type, 'text']);
      });
    }

    function placeholder(object: SurveyObject, path: Path = [], identity = path, context = '') {
      const key = object.placeholder === undefined && object.placeHolder !== undefined ? 'placeHolder' : 'placeholder';
      add(translate('Texte indicatif') + context, object[key], [...path, key], [...identity, 'placeholder']);
    }

    return { add, properties, choices, validators, placeholder };
  }

  const form = group(draft.properties, ['formulaire'], translate('Formulaire'));
  form.properties(draft.properties, {
    title: 'Titre du formulaire', description: 'Description du formulaire', logo: 'Adresse du logo',
    startSurveyText: 'Bouton Démarrer', pagePrevText: 'Bouton Précédent', pageNextText: 'Bouton Suivant',
    completeText: 'Bouton Terminer', previewText: 'Bouton de prévisualisation', editText: 'Bouton Modifier',
    completedHtml: 'Message de fin (HTML)', completedBeforeHtml: 'Message si le formulaire a déjà été rempli (HTML)',
    loadingHtml: 'Message de chargement (HTML)', questionTitleTemplate: 'Modèle des titres de question',
  });
  if (Array.isArray(draft.properties.completedHtmlOnCondition)) {
    draft.properties.completedHtmlOnCondition.forEach((rule: unknown, index) => {
      if (isSurveyObject(rule)) form.add(translate('Message de fin conditionnel {0} (HTML)', index + 1), rule.html,
        ['completedHtmlOnCondition', index, 'html']);
    });
  }

  if (!draft.singlePage) {
    const pageNames = new Map<unknown, number>();
    for (const { properties: { name } } of draft.pages) pageNames.set(name, (pageNames.get(name) ?? 0) + 1);
    draft.pages.forEach((page, index) => {
      const { properties, properties: { name } } = page;
      const key = typeof name === 'string' && name && pageNames.get(name) === 1 ? ['nom', name] : ['position', index + 1];
      group(properties, ['pages', ...key], translate('Page {0} · {1}', index + 1, getPageTitle(page)), page.id).properties(properties, {
        title: 'Titre de la page', description: 'Description de la page',
        requiredErrorText: 'Message pour une réponse manquante',
        navigationTitle: 'Titre de navigation', navigationDescription: 'Description de navigation',
      });
    });
  }

  for (const { entry, parent } of elements) {
    const question = entry.definition;
    const panel = isPanel(entry);
    const type = question.type;
    if (!panel && !Serializer.isDescendantOf(type, 'question')) continue;
    const scope = parent.templates.flatMap((template) => ['modele', ...elementKey(template)]);
    const { properties, choices, add, validators, placeholder } = group(question, ['elements', ...scope, ...elementKey(entry)],
      `${getContainerPath(parent)} › ${getQuestionTitle(question)}${question.name ? ` (${question.name})` : ''}`, parent.page.id);
    properties(question, {
      title: panel ? 'Titre du panneau' : 'Libellé de la question',
      description: panel ? 'Description du panneau' : 'Texte d’aide',
      requiredErrorText: 'Message pour une réponse manquante',
      ...questionTexts[type],
    });
    if (type === 'panel') continue;

    properties(question, {
      commentText: 'Libellé du commentaire', commentPlaceholder: 'Texte indicatif du commentaire',
      defaultDisplayValue: 'Texte affiché en l’absence de réponse',
    });
    if (Serializer.isDescendantOf(type, 'selectbase')) {
      for (const [key, label] of Object.entries(choiceTexts)) {
        if (Serializer.findProperty(type, key)?.isLocalizable) add(translate(label), question[key], [key]);
      }
    }
    if (Serializer.isDescendantOf(type, 'selectbase') || type === 'matrixdropdown' || type === 'matrixdynamic') {
      choices(question.choices, ['choices'], translate('Option'), ['choices'], type === 'imagepicker');
    }
    if (type === 'matrix' || type === 'matrixdropdown') choices(question.rows, ['rows'], translate('Ligne'));
    if (type === 'matrix') choices(question.columns, ['columns'], translate('Colonne'));
    if (type === 'matrixdropdown' || type === 'matrixdynamic') {
      properties(question, { keyDuplicationError: 'Message de doublon', singleInputTitleTemplate: 'Modèle des titres de cellule' });
      if (Array.isArray(question.columns)) question.columns.forEach((column: unknown, index) => {
        if (!isSurveyObject(column) || typeof column.name !== 'string') return;
        const id = ['columns', column.name];
        const path = ['columns', index];
        const context = ` · ${column.name}`;
        add(translate('Colonne') + context, column.title, [...path, 'title'], [...id, 'title'], column.name);
        properties(column, {
          cellHint: 'Aide de cellule', requiredErrorText: 'Message pour une cellule vide',
          totalFormat: 'Format du total', defaultDisplayValue: 'Texte affiché en l’absence de réponse',
        }, path, id, context);
        if (column.placeholder !== undefined || column.placeHolder !== undefined) placeholder(column, path, id, context);
        choices(column.choices, [...path, 'choices'], translate('Option de {0}', column.name), [...id, 'choices']);
        validators(column.validators, [...path, 'validators'], [...id, 'validators'], context);
      });
    }
    if (type === 'rating') {
      const minimum = question.minRateDescription === undefined && question.mininumRateDescription !== undefined
        ? 'mininumRateDescription' : 'minRateDescription';
      const maximum = question.maxRateDescription === undefined && question.maximumRateDescription !== undefined
        ? 'maximumRateDescription' : 'maxRateDescription';
      properties(question, { [minimum]: 'Libellé de la note minimale', [maximum]: 'Libellé de la note maximale' });
      choices(question.rateValues, ['rateValues'], translate('Note'));
    }
    if (type === 'multipletext' && Array.isArray(question.items)) {
      question.items.forEach((item: unknown, index) => {
        if (!isSurveyObject(item) || typeof item.name !== 'string') return;
        const path = ['items', index];
        const id = ['items', item.name];
        const context = ` · ${item.name}`;
        add(translate('Libellé') + context, item.title, [...path, 'title'], [...id, 'title'], item.name);
        placeholder(item, path, id, context);
        properties(item, { requiredErrorText: 'Message pour un sous-champ vide' }, path, id, context);
        validators(item.validators, [...path, 'validators'], [...id, 'validators'], context);
      });
    }
    if (Serializer.findProperty(type, 'placeholder')?.isLocalizable) placeholder(question);
    if (type === 'text') properties(question, { minErrorText: 'Message sous le minimum', maxErrorText: 'Message au-dessus du maximum' });
    validators(question.validators, ['validators']);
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
      const current = parent[key];
      const item: SurveyObject = isSurveyObject(current) ? { ...current } : { value: choice };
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
