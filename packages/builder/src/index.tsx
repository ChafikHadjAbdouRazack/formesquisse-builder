import { useId } from 'react';
import { QuestionEditor } from './question-editor.js';
import { SurveyView } from './survey-view.js';

export interface FormesquisseBuilderProps {
  schema?: object;
}

export function FormesquisseBuilder({ schema }: FormesquisseBuilderProps) {
  return schema ? <SurveyPreview schema={schema} /> : <QuestionEditor />;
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
