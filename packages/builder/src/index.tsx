import { useId, useMemo } from 'react';
import { Model } from 'survey-core';
import 'survey-core/i18n/french';
import { Survey } from 'survey-react-ui';
import { QuestionEditor } from './question-editor.js';

export interface FormesquisseBuilderProps {
  schema?: object;
}

export function FormesquisseBuilder({ schema }: FormesquisseBuilderProps) {
  return schema ? <SurveyPreview schema={schema} /> : <QuestionEditor />;
}

function SurveyPreview({ schema }: { schema: object }) {
  const headingId = useId();
  const model = useMemo(() => new Model(schema), [schema]);

  return (
    <section aria-labelledby={headingId}>
      <h1 id={headingId}>Aperçu du formulaire</h1>
      <Survey model={model} />
    </section>
  );
}
