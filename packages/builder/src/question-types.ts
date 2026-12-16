export const questionTypes = {
  text: {
    label: 'Texte',
    description: 'Une réponse libre sur une ligne',
    title: 'Nouvelle question texte',
    icon: 'Aa',
  },
  comment: {
    label: 'Texte long',
    description: 'Une réponse sur plusieurs lignes',
    title: 'Nouvelle question à texte long',
    icon: '≡',
  },
  number: {
    label: 'Nombre',
    description: 'Une réponse numérique',
    title: 'Nouvelle question numérique',
    icon: '123',
  },
  date: {
    label: 'Date',
    description: 'Une date dans le calendrier',
    title: 'Nouvelle question de date',
    icon: '01',
  },
  radiogroup: {
    label: 'Choix unique',
    description: 'Une réponse parmi les options',
    title: 'Nouvelle question à choix unique',
    icon: '◉',
  },
  checkbox: {
    label: 'Choix multiple',
    description: 'Plusieurs réponses possibles',
    title: 'Nouvelle question à choix multiple',
    icon: '☑',
  },
  dropdown: {
    label: 'Liste déroulante',
    description: 'Une réponse dans une liste',
    title: 'Nouvelle question à liste déroulante',
    icon: '⌄',
  },
  boolean: {
    label: 'Oui / Non',
    description: 'Deux réponses possibles',
    title: 'Nouvelle question Oui / Non',
    icon: '±',
  },
  tagbox: {
    label: 'Liste multisélection',
    description: 'Plusieurs réponses dans une liste',
    title: 'Nouvelle liste multisélection',
    icon: '☷',
  },
  slider: {
    label: 'Curseur',
    description: 'Une valeur ou une plage numérique',
    title: 'Nouveau curseur',
    icon: '↔',
  },
  html: {
    label: 'Bloc HTML',
    description: 'Un contenu HTML dans le formulaire',
    title: 'Nouveau bloc HTML',
    icon: '<>',
  },
  image: {
    label: 'Image statique',
    description: 'Une illustration sans réponse',
    title: 'Nouvelle image',
    icon: '▣',
  },
  expression: {
    label: 'Expression',
    description: 'Un résultat calculé',
    title: 'Nouveau résultat calculé',
    icon: 'ƒ',
  },
  filter: {
    label: 'Filtre d’enregistrements',
    description: 'Rechercher dans une matrice ou un panneau répétable',
    title: 'Nouveau filtre',
    icon: '⌕',
  },
  rating: {
    label: 'Notation',
    description: 'Une note sur une échelle',
    title: 'Nouvelle question de notation',
    icon: '★',
  },
  ranking: {
    label: 'Classement',
    description: 'Des options à mettre dans l’ordre',
    title: 'Nouvelle question de classement',
    icon: '↕',
  },
  imagepicker: {
    label: 'Sélection d’images',
    description: 'Une ou plusieurs images au choix',
    title: 'Nouvelle sélection d’images',
    icon: '▧',
  },
  multipletext: {
    label: 'Groupe de zones de texte',
    description: 'Plusieurs réponses dans une question',
    title: 'Nouveau groupe de zones de texte',
    icon: '▤',
  },
  matrix: {
    label: 'Matrice à choix unique',
    description: 'Une réponse par ligne sur une même échelle',
    title: 'Nouvelle matrice à choix unique',
    icon: '⊞',
  },
  matrixdropdown: {
    label: 'Matrice à choix multiple',
    description: 'Des lignes fixes avec des cellules configurables',
    title: 'Nouvelle matrice à choix multiple',
    icon: '⊟',
  },
  matrixdynamic: {
    label: 'Matrice à lignes dynamiques',
    description: 'Des lignes à ajouter ou à retirer en répondant',
    title: 'Nouvelle matrice à lignes dynamiques',
    icon: '⊕',
  },
  file: {
    label: 'Fichier',
    description: 'Une ou plusieurs pièces jointes',
    title: 'Nouvelle pièce jointe',
    icon: '⇧',
  },
  signaturepad: {
    label: 'Signature',
    description: 'Une signature à tracer',
    title: 'Nouvelle signature',
    icon: '✎',
  },
} as const;

export type QuestionType = keyof typeof questionTypes;

export type SurveyObject = Record<string, unknown>;

export interface SurveyElement extends SurveyObject {
  type: string;
  name?: string;
}

interface BaseQuestion extends SurveyElement {
  name: string;
  isRequired?: boolean;
  visibleIf?: string;
}

export type ChoiceValue = string | number | boolean;
export type Choice = ChoiceValue | (SurveyObject & { value: ChoiceValue });

interface StaticChoiceQuestion extends BaseQuestion {
  type: 'radiogroup' | 'checkbox' | 'dropdown' | 'tagbox';
  choices?: Choice[];
}

export interface RankingQuestion extends BaseQuestion {
  type: 'ranking';
  choices?: Choice[];
  selectToRankEnabled?: boolean;
  selectToRankAreasLayout?: 'horizontal' | 'vertical';
}

export interface ImagePickerQuestion extends BaseQuestion {
  type: 'imagepicker';
  choices?: Choice[];
  multiSelect?: boolean;
  showLabel?: boolean;
  imageFit?: 'contain' | 'cover' | 'fill' | 'none';
}

export type ChoiceQuestion = StaticChoiceQuestion | RankingQuestion | ImagePickerQuestion;

export const ratingFormats = { labels: 'Boutons', stars: 'Étoiles', smileys: 'Visages' } as const;

export interface RatingQuestion extends BaseQuestion {
  type: 'rating';
  rateType?: keyof typeof ratingFormats;
  rateMin?: number;
  rateMax?: number;
  rateStep?: number;
}

export interface TextItem extends SurveyObject {
  name: string;
  inputType?: string;
  isRequired?: boolean;
}

export interface MultipleTextQuestion extends BaseQuestion {
  type: 'multipletext';
  items?: TextItem[];
  colCount?: number;
}

export const textInputTypes = {
  text: 'Texte',
  email: 'Courriel',
  tel: 'Téléphone',
  number: 'Nombre',
  date: 'Date',
  url: 'Adresse web',
};

export const questionInputTypes = {
  ...textInputTypes,
  password: 'Mot de passe',
  'datetime-local': 'Date et heure',
  time: 'Heure',
  month: 'Mois',
  week: 'Semaine',
  range: 'Curseur numérique',
  color: 'Couleur',
} as const;

const boundedInputTypes = ['number', 'range', 'date', 'datetime-local', 'time', 'month', 'week'] as const;
type BoundedInputType = (typeof boundedInputTypes)[number];

type TextQuestion = BaseQuestion & { type: 'text'; inputType?: keyof typeof questionInputTypes };

interface SingleChoiceMatrix extends BaseQuestion {
  type: 'matrix';
  rows?: Choice[];
  columns?: Choice[];
}

export interface MatrixColumn extends SurveyObject {
  name: string;
  cellType?: string;
}

interface MatrixWithCellEditors extends BaseQuestion {
  columns?: MatrixColumn[];
  cellType?: string;
}

interface FixedMatrix extends MatrixWithCellEditors {
  type: 'matrixdropdown';
  rows?: Choice[];
}

export interface DynamicMatrix extends MatrixWithCellEditors {
  type: 'matrixdynamic';
  rowCount?: number;
  minRowCount?: number;
  maxRowCount?: number;
}

export type CellMatrix = FixedMatrix | DynamicMatrix;
export type MatrixQuestion = SingleChoiceMatrix | CellMatrix;

export interface CommentQuestion extends BaseQuestion {
  type: 'comment';
  rows?: number;
  maxLength?: number;
}

export interface RangeQuestion extends TextQuestion {
  inputType: BoundedInputType;
  min?: string | number;
  max?: string | number;
  minErrorText?: string;
  maxErrorText?: string;
}

interface AttachmentQuestion extends BaseQuestion {
  storeDataAsText?: boolean;
  waitForUpload?: boolean;
}

export interface FileQuestion extends AttachmentQuestion {
  type: 'file';
  sourceType?: string;
  cameraFacingMode?: string;
  acceptedCategories?: string[];
  acceptedTypes?: string | string[];
  allowMultiple?: boolean;
  maxFiles?: number;
  maxSize?: number;
  showPreview?: boolean;
  confirmDelete?: boolean;
}

export const fileMessages = {
  filePlaceholder: 'Message sans fichier',
  photoPlaceholder: 'Message sans photo',
  fileOrPhotoPlaceholder: 'Message sans fichier ni photo',
  chooseButtonCaption: 'Bouton de sélection de fichier',
  takePhotoCaption: 'Bouton de prise de photo',
  replaceButtonCaption: 'Bouton de remplacement',
  removeFileCaption: 'Bouton de retrait d’un fichier',
  clearButtonCaption: 'Bouton de retrait de tous les fichiers',
  confirmRemoveMessage: 'Confirmation pour un fichier',
  confirmRemoveAllMessage: 'Confirmation pour tous les fichiers',
};

export const signatureFormats = { png: 'PNG', jpeg: 'JPEG', svg: 'SVG' } as const;

export interface SignatureQuestion extends AttachmentQuestion {
  type: 'signaturepad';
  signatureWidth?: number;
  signatureHeight?: number;
  signatureAutoScaleEnabled?: boolean;
  dataFormat?: keyof typeof signatureFormats;
  penColor?: string;
  penMinWidth?: number;
  penMaxWidth?: number;
  backgroundColor?: string;
  backgroundImage?: string;
  allowClear?: boolean;
}

export const nativeTypeProperties = {
  boolean: ['labelTrue', 'labelFalse', 'displayMode'],
  tagbox: ['placeholder', 'maxSelectedChoices', 'searchEnabled'],
  slider: ['sliderType', 'min', 'max', 'step'],
  html: ['html'],
  image: ['imageLink', 'altText', 'imageWidth', 'imageHeight', 'imageFit'],
  expression: ['expression', 'displayStyle', 'currency'],
  filter: ['targetQuestion', 'searchFields', 'searchPlaceholder', 'showSearchBar'],
} as const;

type NativeQuestion = BaseQuestion & { type: Exclude<keyof typeof nativeTypeProperties, 'tagbox'> };

export function isDisplayElement({ type }: SurveyElement) {
  return type === 'html' || type === 'image' || type === 'filter';
}

export type Question = NativeQuestion | TextQuestion
  | CommentQuestion | ChoiceQuestion | RatingQuestion | MultipleTextQuestion | MatrixQuestion
  | FileQuestion | SignatureQuestion;

export function isSurveyObject(value: unknown): value is SurveyObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function getSurveyText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!isSurveyObject(value)) return '';
  return [value.fr, value.default, ...Object.values(value)].find((text) => typeof text === 'string') ?? '';
}

// Edit only the translation shown by getSurveyText. Keep unknown metadata intact.
export function titleEditor(value: unknown) {
  if (isEditableText(value)) return (title: string) => title;
  if (!isSurveyObject(value)) return;
  const key = ['fr', 'default', ...Object.keys(value)].find(code => typeof value[code] === 'string');
  if (key && /^(default|[a-z]{2,8}(-[a-z0-9]{1,8})*)$/i.test(key)) {
    return (title: string) => ({ ...value, [key]: title });
  }
}

export function isEditableText(value: unknown) {
  return value === undefined || typeof value === 'string';
}

function isOptionalBoolean(value: unknown) {
  return value === undefined || typeof value === 'boolean';
}

function isChoiceValue(value: unknown): value is ChoiceValue {
  return typeof value === 'string' && Boolean(value.trim()) || typeof value === 'boolean' || Number.isFinite(value);
}

export function getChoiceValue(choice: Choice) {
  return typeof choice === 'object' ? choice.value : choice;
}

export function getChoiceText(choice: Choice) {
  const text = typeof choice === 'object' ? getSurveyText(choice.text) : '';
  return text || String(getChoiceValue(choice));
}

export function isChoiceQuestion(question: Question): question is ChoiceQuestion {
  return question.type === 'radiogroup' || question.type === 'checkbox' || question.type === 'dropdown'
    || question.type === 'tagbox' || question.type === 'ranking' || question.type === 'imagepicker';
}

export function isMatrixQuestion(question: Question): question is MatrixQuestion {
  return question.type === 'matrix' || question.type === 'matrixdropdown' || question.type === 'matrixdynamic';
}

export function isRangeQuestion(question: Question): question is RangeQuestion {
  return question.type === 'text' && boundedInputTypes.some((type) => type === question.inputType);
}

export function isNumericInput(type: unknown) {
  return type === 'number' || type === 'range';
}

export function supportsTextValidators(question: Question) {
  return question.type === 'comment' || question.type === 'text' && !isRangeQuestion(question) && question.inputType !== 'color';
}

export function hasRequiredCondition(question: SurveyElement) {
  return typeof question.requiredIf === 'string' && Boolean(question.requiredIf.trim());
}

export function canEditRatingScale(question: RatingQuestion) {
  return question.rateCount === undefined && question.autoGenerate !== false
    && (question.rateValues === undefined || Array.isArray(question.rateValues) && question.rateValues.length === 0)
    && [question.rateMin, question.rateMax, question.rateStep].every((value) => value === undefined || Number.isFinite(value));
}

export function isEditableChoiceList(choices: unknown): choices is Choice[] | undefined {
  if (choices === undefined) return true;
  if (!Array.isArray(choices)) return false;
  const values = choices.map((choice: unknown) => isSurveyObject(choice) ? choice.value : choice);
  return values.every(isChoiceValue) && new Set(values.map(String)).size === values.length;
}

function hasEditableTextItems(items: unknown) {
  if (items === undefined) return true;
  if (!Array.isArray(items) || !items.every((item: unknown): item is TextItem => (
    isSurveyObject(item) && typeof item.name === 'string' && Boolean(item.name.trim())
    && isEditableText(item.inputType) && isOptionalBoolean(item.isRequired)
  ))) return false;
  return new Set(items.map(({ name }) => name.toLowerCase())).size === items.length;
}

function hasEditableMatrixColumns(columns: unknown) {
  if (columns === undefined) return true;
  if (!Array.isArray(columns) || !columns.every((column: unknown): column is MatrixColumn => (
    isSurveyObject(column) && typeof column.name === 'string' && Boolean(column.name.trim()) && isEditableText(column.cellType)
  ))) return false;
  return new Set(columns.map(({ name }) => name.trim().toLowerCase())).size === columns.length;
}

export function canEditMatrixRowCounts(question: DynamicMatrix) {
  return !question.dataSource && !(isSurveyObject(question.bindings) && question.bindings.rowCount)
    && [question.rowCount, question.minRowCount, question.maxRowCount].every((count) => (
      count === undefined || Number.isSafeInteger(count) && count >= 0
    ));
}

export function isEditableQuestion(element: SurveyElement): element is Question {
  if (!element.name || !isEditableText(element.visibleIf)) return false;
  if (!isOptionalBoolean(element.isRequired)) return false;

  switch (element.type) {
    case 'text':
      if (element.inputType === undefined || element.inputType === 'text') return true;
      return typeof element.inputType === 'string' && Object.hasOwn(questionInputTypes, element.inputType);
    case 'comment':
      return [element.rows, element.maxLength].every((setting) => setting === undefined || Number.isSafeInteger(setting));
    case 'radiogroup':
    case 'checkbox':
    case 'dropdown':
    case 'tagbox':
      return isEditableChoiceList(element.choices);
    case 'ranking':
      return isOptionalBoolean(element.selectToRankEnabled)
        && [undefined, 'horizontal', 'vertical'].includes(element.selectToRankAreasLayout as string)
        && isEditableChoiceList(element.choices);
    case 'imagepicker':
      return isOptionalBoolean(element.multiSelect) && isOptionalBoolean(element.showLabel)
        && [undefined, 'contain', 'cover', 'fill', 'none'].includes(element.imageFit as string)
        && isEditableChoiceList(element.choices);
    case 'boolean':
    case 'slider':
    case 'html':
    case 'image':
    case 'expression':
    case 'filter':
      return true;
    case 'rating':
      return element.rateType === undefined || typeof element.rateType === 'string' && Object.hasOwn(ratingFormats, element.rateType);
    case 'multipletext':
      return (element.colCount === undefined || Number.isSafeInteger(element.colCount)) && hasEditableTextItems(element.items);
    case 'matrix':
      return isEditableChoiceList(element.rows) && isEditableChoiceList(element.columns);
    case 'matrixdropdown':
      return isEditableText(element.cellType) && isEditableChoiceList(element.rows) && hasEditableMatrixColumns(element.columns);
    case 'matrixdynamic':
      return isEditableText(element.cellType) && hasEditableMatrixColumns(element.columns);
    case 'file':
      return [element.allowMultiple, element.showPreview, element.storeDataAsText, element.waitForUpload].every(isOptionalBoolean)
        && (isEditableText(element.acceptedTypes) || Array.isArray(element.acceptedTypes)
          && element.acceptedTypes.every((type: unknown) => typeof type === 'string'))
        && [element.maxSize, element.maxFiles].every((limit) => limit === undefined || typeof limit === 'number'
          && Number.isSafeInteger(limit) && limit >= 0);
    case 'signaturepad':
      return [element.signatureAutoScaleEnabled, element.allowClear, element.storeDataAsText, element.waitForUpload].every(isOptionalBoolean)
        && [element.penColor, element.backgroundColor].every(isEditableText)
        && [element.signatureWidth, element.signatureHeight].every((size) => size === undefined || typeof size === 'number'
          && Number.isSafeInteger(size) && size > 0)
        && (element.dataFormat === undefined || typeof element.dataFormat === 'string' && Object.hasOwn(signatureFormats, element.dataFormat));
    default:
      return false;
  }
}

export function getPreservedQuestionProperties(question: Question) {
  const editable = ['type', 'name', 'isRequired', 'visibleIf', 'requiredIf', 'enableIf', 'requiredErrorText'];
  if (question.startWithNewLine === undefined || typeof question.startWithNewLine === 'boolean') editable.push('startWithNewLine');
  if (titleEditor(question.title)) editable.push('title');
  if (isEditableText(question.description)) editable.push('description');
  if (isChoiceQuestion(question)) {
    editable.push('choices', 'choicesOrder', 'choicesFromQuestion', 'choicesFromQuestionMode', 'choicesByUrl',
      'choicesVisibleIf', 'choicesEnableIf', 'showOtherItem', 'otherText', 'showNoneItem', 'noneText',
      'showRefuseItem', 'refuseText', 'showDontKnowItem', 'dontKnowText');
    if (question.type === 'checkbox' || question.type === 'tagbox') editable.push('showSelectAllItem', 'selectAllText');
  }
  if (Object.hasOwn(nativeTypeProperties, question.type)) {
    const properties = nativeTypeProperties[question.type as keyof typeof nativeTypeProperties];
    editable.push(...properties);
  }
  if (question.type === 'ranking') {
    editable.push('selectToRankEnabled', 'selectToRankAreasLayout', 'selectToRankSwapAreas',
      'minSelectedChoices', 'maxSelectedChoices');
    for (const key of ['selectToRankEmptyRankedAreaText', 'selectToRankEmptyUnrankedAreaText']) {
      if (isEditableText(question[key])) editable.push(key);
    }
  }
  if (question.type === 'imagepicker') {
    editable.push('multiSelect', 'showLabel', 'imageFit', 'contentMode',
      'imageWidth', 'imageHeight', 'minImageWidth', 'maxImageWidth', 'minImageHeight', 'maxImageHeight');
  }
  if (question.type === 'rating') {
    editable.push('rateType', 'rateDisplayMode', 'displayMode');
    if (isEditableChoiceList(question.rateValues)) editable.push('rateValues', 'autoGenerate');
    if (canEditRatingScale(question)) editable.push('rateMin', 'rateMax', 'rateStep');
    if (isEditableText(question.minRateDescription) && question.mininumRateDescription === undefined) editable.push('minRateDescription');
    if (isEditableText(question.maxRateDescription) && question.maximumRateDescription === undefined) editable.push('maxRateDescription');
  }
  if (question.type === 'multipletext') editable.push('items', 'colCount');
  if (isMatrixQuestion(question)) {
    editable.push('columns');
    for (const property of ['rowsVisibleIf', 'columnsVisibleIf']) {
      if (isEditableText(question[property])) editable.push(property);
    }
    if (question.type === 'matrixdynamic' && !question.dataSource
      && !(isSurveyObject(question.bindings) && question.bindings.rowCount)
      && isEditableText(question.rowCountExpression)) editable.push('rowCountExpression');
    if (question.type === 'matrix' && isOptionalBoolean(question.eachRowRequired)) editable.push('eachRowRequired');
    if (question.type !== 'matrixdynamic') editable.push('rows');
    if (question.type !== 'matrix') {
      editable.push('cellType');
      if (isEditableChoiceList(question.choices)) editable.push('choices');
    }
    if (question.type === 'matrixdynamic' && canEditMatrixRowCounts(question)) {
      editable.push('rowCount', 'minRowCount', 'maxRowCount');
    }
  }
  if (question.type === 'comment') editable.push('rows', 'maxLength');
  if (question.type === 'text') editable.push('inputType');
  if (question.type === 'text' || question.type === 'comment') {
    for (const property of ['defaultValueExpression', 'minValueExpression', 'maxValueExpression']) {
      if ((property === 'defaultValueExpression' || isRangeQuestion(question)) && isEditableText(question[property])) editable.push(property);
    }
    const placeholderKey = question.placeholder === undefined && question.placeHolder !== undefined ? 'placeHolder' : 'placeholder';
    if (isEditableText(question[placeholderKey])) editable.push(placeholderKey);
    if (isEditableText(question.defaultValue) || Number.isFinite(question.defaultValue)) editable.push('defaultValue');
  }
  if (isRangeQuestion(question)) {
    for (const bound of ['min', 'max'] as const) {
      if (isEditableText(question[bound]) || Number.isFinite(question[bound])) editable.push(bound);
    }
    if (isNumericInput(question.inputType)) {
      editable.push('minErrorText', 'maxErrorText');
      if (isEditableText(question.step) || Number.isFinite(question.step)) editable.push('step');
    }
  }
  if (!isDisplayElement(question) && (question.validators === undefined || Array.isArray(question.validators))) editable.push('validators');
  if (question.type === 'file' || question.type === 'signaturepad') editable.push('storeDataAsText', 'waitForUpload');
  if (question.type === 'file') {
    editable.push('acceptedTypes', 'allowMultiple', 'maxFiles', 'maxSize', 'showPreview', 'sourceType', 'cameraFacingMode');
    if (Array.isArray(question.acceptedCategories)) editable.push('acceptedCategories');
    if (isOptionalBoolean(question.confirmDelete)) editable.push('confirmDelete');
    editable.push(...Object.keys(fileMessages).filter((key) => {
      const value = question[key];
      return isEditableText(isSurveyObject(value) ? value.default : value);
    }));
  }
  if (question.type === 'signaturepad') {
    editable.push('signatureWidth', 'signatureHeight', 'signatureAutoScaleEnabled', 'dataFormat', 'penColor', 'backgroundColor', 'allowClear');
    if (isEditableText(question.backgroundImage)) editable.push('backgroundImage');
    for (const key of ['penMinWidth', 'penMaxWidth']) {
      if (Number.isFinite(question[key])) editable.push(key);
    }
  }
  return Object.keys(question).filter((key) => !editable.includes(key) && question[key] !== undefined);
}

export function createChoice(number: number): Choice {
  return { value: `option_${number}`, text: `Option ${number}` };
}

export function createTextItem(number: number): TextItem {
  return { name: `champ_${number}`, title: `Zone de texte ${number}` };
}

export function createMatrixChoice(kind: 'ligne' | 'colonne' | 'option', number: number): Choice {
  if (kind === 'option') return createChoice(number);
  return { value: `${kind}_${number}`, text: `${kind === 'ligne' ? 'Ligne' : 'Colonne'} ${number}` };
}

export function createMatrixColumn(number: number): MatrixColumn {
  return { name: `colonne_${number}`, title: `Colonne ${number}` };
}

export function createQuestion(type: QuestionType, name: string): Question {
  const properties = { name, title: questionTypes[type].title };

  switch (type) {
    case 'number':
    case 'date':
      return { ...properties, type: 'text', inputType: type };
    case 'radiogroup':
    case 'checkbox':
    case 'dropdown':
    case 'tagbox':
    case 'ranking':
      return { ...properties, type, choices: [createChoice(1), createChoice(2)] };
    case 'html':
      return { name, type, html: '<p>Votre contenu</p>' };
    case 'image':
      return { name, type };
    case 'imagepicker':
      return { ...properties, type, showLabel: true, choices: [createChoice(1), createChoice(2)] };
    case 'multipletext':
      return { ...properties, type, items: [createTextItem(1), createTextItem(2)] };
    case 'matrix':
      return {
        ...properties, type,
        rows: [createMatrixChoice('ligne', 1), createMatrixChoice('ligne', 2)],
        columns: [createMatrixChoice('colonne', 1), createMatrixChoice('colonne', 2)],
      };
    case 'matrixdropdown':
      return {
        ...properties, type, cellType: 'checkbox',
        rows: [createMatrixChoice('ligne', 1), createMatrixChoice('ligne', 2)],
        columns: [createMatrixColumn(1), createMatrixColumn(2)],
        choices: [createChoice(1), createChoice(2)],
      };
    case 'matrixdynamic':
      return {
        ...properties, type, cellType: 'text', rowCount: 1,
        columns: [createMatrixColumn(1), { ...createMatrixColumn(2), inputType: 'number' }],
      };
    case 'signaturepad':
      return { ...properties, type, signatureAutoScaleEnabled: true };
    case 'file':
    case 'comment':
    case 'rating':
    case 'boolean':
    case 'slider':
    case 'filter':
    case 'expression':
    case 'text':
      return { ...properties, type };
  }
}

export function getQuestionTitle(question: SurveyElement) {
  return getSurveyText(question.title).trim() || question.name || question.type;
}

export const panelTypes = {
  panel: { label: 'Panneau', title: 'Nouveau panneau', description: 'Regrouper des éléments', icon: '▣' },
  paneldynamic: { label: 'Panneau répétable', title: 'Nouveau panneau répétable', description: 'Répéter un modèle de questions', icon: '⧉' },
} as const;
