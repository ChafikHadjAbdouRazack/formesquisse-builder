import { useId } from 'react';
import { QuestionEditor } from './question-editor.js';
import type { QuestionEditorProps } from './question-editor.js';
import { parseSurveyDocument, toSurveySchema } from './survey-document.js';
import type { FormesquisseTheme } from './survey-theme.js';
import { isEnglishForm, SurveyView } from './survey-view.js';
import type { FormesquisseAttachmentHandlers, FormesquisseSubmitHandler } from './survey-view.js';

export type { FormesquisseDestination } from './survey-document.js';
export type * from './editor-extensions.js';
export type { FormesquisseOperation as FormesquisseEditorOperation } from './editor-extensions.js';
export type { FormesquisseOperation as FormesquisseCollaborationOperation } from './collaboration.js';
export type { FormesquissePersistence, FormesquisseSaveContext } from './editor-save.js';
export type { FormesquisseSaveStatus, FormesquisseLocation, FormesquisseNavigation } from './question-editor.js';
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
  /** Heading for the public form. Pass null to use the host page heading. */
  publicHeading?: string | null;
  theme?: FormesquisseTheme;
  attachmentHandlers?: FormesquisseAttachmentHandlers;
  onSubmit?: FormesquisseSubmitHandler;
}

export function FormesquisseBuilder({ schema, publicHeading, theme, attachmentHandlers, onSubmit, ...editorProps }: FormesquisseBuilderProps) {
  return schema ? (
    <SurveyPreview publicHeading={publicHeading} destinations={editorProps.destinations} schema={schema} theme={theme} attachmentHandlers={attachmentHandlers} onSubmit={onSubmit} />
  ) : <QuestionEditor {...editorProps} />;
}

export function parseFormesquisseDocument(text: string) {
  return toSurveySchema(parseSurveyDocument(text));
}

function SurveyPreview(props: Pick<FormesquisseBuilderProps, 'publicHeading' | 'destinations' | 'theme' | 'attachmentHandlers' | 'onSubmit'> & {
  schema: object;
}) {
  const headingId = useId();

  const { publicHeading, ...survey } = props;
  const heading = publicHeading === undefined
    ? isEnglishForm(survey.schema) ? 'Form preview' : 'Aperçu du formulaire'
    : publicHeading;
  return (
    <section aria-labelledby={heading ? headingId : undefined}>
      {heading && <h1 id={headingId}>{heading}</h1>}
      <SurveyView {...survey} />
    </section>
  );
}

export { createFormesquissePreset, parseFormesquissePreset, configurationFromPreset } from './editor-preset.js';
export type { FormesquissePreset } from './editor-preset.js';
export { FormesquissePresetEditor } from './preset-editor.js';
export { createFormesquisseStructure } from './collaboration-structure.js';
export { purgeFormesquisseDraft, createFormesquisseCollaboration, FormesquisseWriteDenied } from './collaboration.js';
export type { FormesquisseConflict } from './collaboration-conflicts.js';
export type { FormesquisseRecovery, FormesquisseRecoveryStatus, FormesquisseSnapshot, FormesquisseOperation, FormesquisseTransport } from './collaboration.js';
