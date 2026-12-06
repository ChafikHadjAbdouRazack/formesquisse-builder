import { useId } from 'react';
import { QuestionEditor } from './question-editor.js';
import type { QuestionEditorProps } from './question-editor.js';
import { parseSurveyDocument, toSurveySchema } from './survey-document.js';
import type { FormesquisseTheme } from './survey-theme.js';
import { SurveyView } from './survey-view.js';

export type { FormesquisseSaveStatus } from './question-editor.js';
export type { SurveyObject as FormesquisseDocument } from './question-types.js';
export { parseFormesquisseTheme } from './survey-theme.js';
export type { FormesquisseTheme } from './survey-theme.js';

export interface FormesquisseBuilderProps extends QuestionEditorProps {
  schema?: object;
  theme?: FormesquisseTheme;
}

export function FormesquisseBuilder({ schema, theme, ...editorProps }: FormesquisseBuilderProps) {
  return schema ? <SurveyPreview schema={schema} theme={theme} /> : <QuestionEditor {...editorProps} />;
}

export function parseFormesquisseDocument(text: string) {
  return toSurveySchema(parseSurveyDocument(text));
}

function SurveyPreview({ schema, theme }: { schema: object; theme?: FormesquisseTheme }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h1 id={headingId}>Aperçu du formulaire</h1>
      <SurveyView schema={schema} theme={theme} />
    </section>
  );
}
