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

interface BaseQuestion {
  name: string;
  title: string;
  description?: string;
  isRequired?: boolean;
  visibleIf?: string;
}

export interface Choice {
  value: string;
  text: string;
}

export interface ChoiceQuestion extends BaseQuestion {
  type: 'radiogroup' | 'checkbox' | 'dropdown';
  choices: Choice[];
}

export interface CommentQuestion extends BaseQuestion {
  type: 'comment';
  rows?: number;
  maxLength?: number;
}

export interface RangeQuestion extends BaseQuestion {
  type: 'text';
  inputType: 'number' | 'date';
  min?: string;
  max?: string;
  minErrorText?: string;
  maxErrorText?: string;
}

export type Question = BaseQuestion & { type: 'text'; inputType?: undefined }
  | CommentQuestion | RangeQuestion | ChoiceQuestion;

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

export function getQuestionTitle(question: Question) {
  return question.title.trim() || question.name;
}
