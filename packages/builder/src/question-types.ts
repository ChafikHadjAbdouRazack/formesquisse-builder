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

type ChoiceValue = string | number | boolean;
export type Choice = ChoiceValue | (SurveyObject & { value: ChoiceValue });

export interface ChoiceQuestion extends BaseQuestion {
  type: 'radiogroup' | 'checkbox' | 'dropdown';
  choices?: Choice[];
}

export interface CommentQuestion extends BaseQuestion {
  type: 'comment';
  rows?: number;
  maxLength?: number;
}

export interface RangeQuestion extends BaseQuestion {
  type: 'text';
  inputType: 'number' | 'date';
  min?: string | number;
  max?: string | number;
  minErrorText?: string;
  maxErrorText?: string;
}

export type Question = BaseQuestion & { type: 'text'; inputType?: 'text' }
  | CommentQuestion | RangeQuestion | ChoiceQuestion;

export function isSurveyObject(value: unknown): value is SurveyObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function getSurveyText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!isSurveyObject(value)) return '';
  return [value.fr, value.default, ...Object.values(value)].find((text) => typeof text === 'string') ?? '';
}

export function isEditableText(value: unknown) {
  return value === undefined || typeof value === 'string';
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
  return question.type === 'radiogroup' || question.type === 'checkbox' || question.type === 'dropdown';
}

export function isRangeQuestion(question: Question): question is RangeQuestion {
  return question.type === 'text' && (question.inputType === 'number' || question.inputType === 'date');
}

export function isEditableQuestion(element: SurveyElement): element is Question {
  if (!element.name || !isEditableText(element.visibleIf)) return false;
  if (element.isRequired !== undefined && typeof element.isRequired !== 'boolean') return false;

  switch (element.type) {
    case 'text':
      if (element.inputType === undefined || element.inputType === 'text') return true;
      return (element.inputType === 'number' || element.inputType === 'date')
        && [element.min, element.max].every((bound) => isEditableText(bound) || Number.isFinite(bound));
    case 'comment':
      return [element.rows, element.maxLength].every((setting) => setting === undefined || Number.isSafeInteger(setting));
    case 'radiogroup':
    case 'checkbox':
    case 'dropdown': {
      if (element.choicesByUrl || element.choicesFromQuestion) return false;
      if (element.choices === undefined) return true;
      if (!Array.isArray(element.choices)) return false;
      const values = element.choices.map((choice: unknown) => isSurveyObject(choice) ? choice.value : choice);
      return values.every(isChoiceValue) && new Set(values.map(String)).size === values.length;
    }
    default:
      return false;
  }
}

export function getPreservedQuestionProperties(question: Question) {
  const editable = ['type', 'name', 'isRequired', 'visibleIf'];
  if (question.startWithNewLine === undefined || typeof question.startWithNewLine === 'boolean') editable.push('startWithNewLine');
  if (isEditableText(question.title)) editable.push('title');
  if (isEditableText(question.description)) editable.push('description');
  if (isChoiceQuestion(question)) editable.push('choices');
  if (question.type === 'comment') editable.push('rows', 'maxLength');
  if (question.type === 'text') editable.push('inputType');
  if (isRangeQuestion(question)) editable.push('min', 'max');
  return Object.keys(question).filter((key) => !editable.includes(key) && question[key] !== undefined);
}

export function createChoice(number: number): Choice {
  return { value: `option_${number}`, text: `Option ${number}` };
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
      return { ...properties, type, choices: [createChoice(1), createChoice(2)] };
    case 'comment':
      return { ...properties, type: 'comment' };
    case 'text':
      return { ...properties, type: 'text' };
  }
}

export function getQuestionTitle(question: SurveyElement) {
  return getSurveyText(question.title).trim() || question.name || question.type;
}
