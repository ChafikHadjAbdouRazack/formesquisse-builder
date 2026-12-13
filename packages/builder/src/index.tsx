import { useId } from 'react';
import { QuestionEditor } from './question-editor.js';
import type { QuestionEditorProps } from './question-editor.js';
import { parseSurveyDocument, toSurveySchema } from './survey-document.js';
import type { FormesquisseTheme } from './survey-theme.js';
import { SurveyView } from './survey-view.js';
import type { FormesquisseAttachmentHandlers, FormesquisseSubmitHandler } from './survey-view.js';

export type * from './editor-extensions.js';
export type { FormesquissePersistence, FormesquisseSaveContext } from './editor-save.js';
export type { FormesquisseSaveStatus } from './question-editor.js';
export type {
  FormesquisseEditorAppearance, FormesquisseEditorConfiguration, FormesquisseEditorProperty,
  FormesquisseEditorTab, FormesquisseFieldTemplate, FormesquisseDesignerConfiguration, FormesquissePreviewConfiguration,
  FormesquissePaletteCategory, FormesquissePaletteConfiguration, FormesquissePaletteGroup, FormesquissePaletteItem,
  FormesquisseJsonEditorProps, FormesquisseCustomProperty, FormesquissePropertyGroup, FormesquissePropertyEditorProps,
  FormesquissePropertyValue,
} from './editor-configuration.js';
export { englishMessages as formesquisseEnglishMessages } from './editor-messages.en.js';
export type { FormesquisseEditorDictionary, FormesquisseEditorDirection } from './editor-localization.js';
export type { SurveyObject as FormesquisseDocument } from './question-types.js';
export { parseFormesquisseTheme } from './survey-theme.js';
export type { FormesquisseTheme } from './survey-theme.js';
export type { FormesquisseAttachmentHandlers, FormesquisseSubmitHandler } from './survey-view.js';

export interface FormesquisseBuilderProps extends QuestionEditorProps {
  schema?: object;
  theme?: FormesquisseTheme;
  attachmentHandlers?: FormesquisseAttachmentHandlers;
  onSubmit?: FormesquisseSubmitHandler;
}

export function FormesquisseBuilder({ schema, theme, attachmentHandlers, onSubmit, ...editorProps }: FormesquisseBuilderProps) {
  return schema ? (
    <SurveyPreview schema={schema} theme={theme} attachmentHandlers={attachmentHandlers} onSubmit={onSubmit} />
  ) : <QuestionEditor {...editorProps} />;
}

export function parseFormesquisseDocument(text: string) {
  return toSurveySchema(parseSurveyDocument(text));
}

function SurveyPreview({ schema, theme, attachmentHandlers, onSubmit }: {
  schema: object;
  theme?: FormesquisseTheme;
  attachmentHandlers?: FormesquisseAttachmentHandlers;
  onSubmit?: FormesquisseSubmitHandler;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h1 id={headingId}>Aperçu du formulaire</h1>
      <SurveyView schema={schema} theme={theme} attachmentHandlers={attachmentHandlers} onSubmit={onSubmit} />
    </section>
  );
}

export { createFormesquissePreset, parseFormesquissePreset, configurationFromPreset } from './editor-preset.js';
export type { FormesquissePreset } from './editor-preset.js';
export { FormesquissePresetEditor } from './preset-editor.js';
export { createFormesquisseCollaboration } from './collaboration.js';
export type { FormesquisseSnapshot, FormesquisseOperation, FormesquisseTransport } from './collaboration.js';
