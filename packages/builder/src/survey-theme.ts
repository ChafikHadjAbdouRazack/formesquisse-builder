import { formatEditorMessage } from './editor-message.js';
import type { TranslateEditorMessage } from './editor-message.js';
import type { IHeader, ITheme } from 'survey-core';
import { isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { parseSurveyJson, SurveyImportError } from './survey-document.js';

export type FormesquisseTheme = ITheme;

function oneOf(...choices: string[]) {
  return (value: unknown) => typeof value === 'string' && choices.includes(value);
}

const isString = (value: unknown) => typeof value === 'string';
const isBoolean = (value: unknown) => typeof value === 'boolean';
const isDimension = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isOpacity = (value: unknown) => typeof value === 'number' && value >= 0 && value <= 1;
const imageFit = oneOf('auto', 'contain', 'cover');
const horizontalAlignment = oneOf('left', 'center', 'right');
const verticalAlignment = oneOf('top', 'middle', 'bottom');

const headerSettings = {
  height: isDimension,
  mobileHeight: isDimension,
  inheritWidthFrom: oneOf('survey', 'container'),
  textAreaWidth: isDimension,
  overlapEnabled: isBoolean,
  backgroundImage: isString,
  backgroundImageOpacity: isOpacity,
  backgroundImageFit: oneOf('cover', 'fill', 'contain', 'tile', 'auto', 'repeat'),
  logoPositionX: horizontalAlignment,
  logoPositionY: verticalAlignment,
  titlePositionX: horizontalAlignment,
  titlePositionY: verticalAlignment,
  descriptionPositionX: horizontalAlignment,
  descriptionPositionY: verticalAlignment,
} satisfies Record<keyof IHeader, (value: unknown) => boolean>;

const themeSettings = {
  themeName: isString,
  colorPalette: oneOf('light', 'dark'),
  isPanelless: isBoolean,
  backgroundImage: isString,
  backgroundImageAttachment: oneOf('fixed', 'scroll'),
  backgroundImageFit: imageFit,
  backgroundOpacity: isOpacity,
  headerView: oneOf('basic', 'advanced'),
  header: (value: unknown) => isSurveyObject(value) && Object.entries(headerSettings).every(
    ([key, accepts]) => !Object.hasOwn(value, key) || accepts(value[key]),
  ),
  cssVariables: (value: unknown) => isSurveyObject(value) && Object.entries(value).every(
    ([key, cssValue]) => /^--[\w-]+$/.test(key) && isString(cssValue),
  ),
} satisfies Record<keyof ITheme, (value: unknown) => boolean>;

function themeIssue(value: unknown, t: TranslateEditorMessage = formatEditorMessage) {
  const fields = Object.entries(themeSettings);
  if (!isSurveyObject(value) || !fields.some(([key]) => Object.hasOwn(value, key))) {
    return t('Le fichier doit contenir un objet de thème SurveyJS.');
  }
  const invalid = fields.find(([key, accepts]) => Object.hasOwn(value, key) && !accepts(value[key]));
  if (invalid) return t('Le réglage « {0} » est invalide pour un thème SurveyJS.', invalid[0]);
}

export function isFormesquisseTheme(value: unknown): value is FormesquisseTheme & SurveyObject {
  return themeIssue(value) === undefined;
}

export function parseFormesquisseTheme(text: string, t = formatEditorMessage): FormesquisseTheme {
  const theme = parseSurveyJson(text, t);
  const issue = themeIssue(theme, t);
  if (issue) throw new SurveyImportError(issue);
  return theme as FormesquisseTheme;
}

export function getRenderableTheme(value: unknown): ITheme | undefined {
  if (!isFormesquisseTheme(value)) return;

  // SurveyJS assigns theme properties to the model. Only send documented appearance settings.
  const theme: ITheme = Object.fromEntries(Object.entries(value).filter(([key]) => Object.hasOwn(themeSettings, key)));
  if (theme.header) {
    theme.header = Object.fromEntries(Object.entries(theme.header).filter(([key]) => Object.hasOwn(headerSettings, key)));
    // Accept the legacy spelling in saved files while giving the renderer the SurveyJS value.
    if (String(theme.header.backgroundImageFit) === 'repeat') theme.header.backgroundImageFit = 'tile';
  }
  if (theme.isPanelless && !theme.cssVariables) theme.cssVariables = {};
  return theme;
}
