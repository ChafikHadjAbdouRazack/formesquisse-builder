import DOMPurify from 'dompurify';
import { useMemo, useState } from 'react';
import { Model, surveyLocalization } from 'survey-core';
import type { ClearFilesEvent, DownloadFileEvent, ISurveyOptions, UploadFilesEvent } from 'survey-core';
import 'survey-core/survey.i18n';
import { Survey } from 'survey-react-ui';
import type { SurveyElement, SurveyObject } from './question-types.js';
import { getRenderableTheme, surveyThemeKey } from './survey-theme.js';
import type { FormesquisseTheme } from './survey-theme.js';
import { surveyLocalesKey } from './survey-translations.js';

class FormSurveyModel extends Model {
  override getLocale() {
    // SurveyJS represents its default locale as an empty string. Resolve the explicit language before the JSON fallback.
    return super.getLocale() || surveyLocalization.defaultLocale;
  }

  override processHtml(html: string, reason?: string) {
    // SurveyJS expands answer placeholders inside processHtml.
    const processed = super.processHtml(html, reason);
    return DOMPurify.isSupported ? DOMPurify.sanitize(processed, { USE_PROFILES: { html: true } }) : '';
  }
}

export interface FormesquisseAttachmentHandlers {
  onUploadFiles?: (model: Model, event: UploadFilesEvent) => void;
  onDownloadFile?: (model: Model, event: DownloadFileEvent) => void;
  onClearFiles?: (model: Model, event: ClearFilesEvent) => void;
}

export function createSurveyModel(schema: object, theme?: FormesquisseTheme, options?: ISurveyOptions) {
  const { [surveyThemeKey]: documentTheme, [surveyLocalesKey]: _languages, ...definition } = schema as SurveyObject;
  const model = new FormSurveyModel(definition, options);
  const appearance = getRenderableTheme(theme ?? documentTheme);
  if (appearance) model.applyTheme(appearance);
  return model;
}

function readPreviewFile(file: File) {
  return new Promise<{ file: File; content: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file, content: reader.result as string });
    reader.onerror = reader.onabort = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function createPreviewSurveyModel(schema: object) {
  return createSurveyModel(schema, undefined, { events: {
    onUploadFiles: (_, { files, callback }) => {
      void Promise.all(files.map(readPreviewFile)).then(
        (attachments) => callback(attachments),
        () => callback('error', 'La pièce jointe de test n’a pas pu être lue.'),
      );
    },
  } });
}

export function SurveyView({ schema, theme, attachmentHandlers, preview = false }: {
  schema: object;
  theme?: FormesquisseTheme;
  attachmentHandlers?: FormesquisseAttachmentHandlers;
  preview?: boolean;
}) {
  const { onUploadFiles, onDownloadFile, onClearFiles } = attachmentHandlers ?? {};
  const model = useMemo(() => preview ? createPreviewSurveyModel(schema) : createSurveyModel(schema, theme, {
    events: { onUploadFiles, onDownloadFile, onClearFiles },
  }), [schema, theme, preview, onUploadFiles, onDownloadFile, onClearFiles]);

  return <Survey model={model} />;
}

export function QuestionPreview({ questions }: { questions: SurveyElement[] }) {
  const [open, setOpen] = useState(false);
  const schema = useMemo(() => ({
    locale: 'fr',
    showQuestionNumbers: 'off',
    showNavigationButtons: false,
    checkErrorsMode: 'onValueChanged',
    validateVisitedEmptyFields: true,
    elements: structuredClone(questions),
  }), [questions]);

  return (
    <details className="fq-question-preview" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{questions.length > 1 ? 'Tester la condition' : 'Tester cette question'}</summary>
      {open && <SurveyView schema={schema} preview />}
    </details>
  );
}
