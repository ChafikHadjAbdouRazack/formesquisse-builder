import { useId } from 'react';
import { QuestionEditor } from './question-editor.js';
import type { QuestionEditorProps } from './question-editor.js';
import { parseSurveyDocument, toSurveySchema } from './survey-document.js';
import { SurveyView } from './survey-view.js';

export type { FormesquisseSaveStatus } from './question-editor.js';
export type { SurveyObject as FormesquisseDocument } from './question-types.js';

export interface FormesquisseBuilderProps extends QuestionEditorProps {
  schema?: object;
}

export function FormesquisseBuilder({ schema, ...editorProps }: FormesquisseBuilderProps) {
  return schema ? <SurveyPreview schema={schema} /> : <QuestionEditor {...editorProps} />;
}

export function parseFormesquisseDocument(text: string) {
  return toSurveySchema(parseSurveyDocument(text));
}

function SurveyPreview({ schema }: { schema: object }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h1 id={headingId}>Aperçu du formulaire</h1>
      <SurveyView schema={schema} />
    </section>
  );
}
