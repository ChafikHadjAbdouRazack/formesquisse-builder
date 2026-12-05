import { useMemo, useState } from 'react';
import { Model } from 'survey-core';
import 'survey-core/i18n/french';
import { Survey } from 'survey-react-ui';
import type { Question } from './question-types.js';

export function SurveyView({ schema }: { schema: object }) {
  const model = useMemo(() => new Model(schema), [schema]);

  return <Survey model={model} />;
}

export function QuestionPreview({ question }: { question: Question }) {
  const [open, setOpen] = useState(false);
  const schema = useMemo(() => ({
    locale: 'fr',
    showQuestionNumbers: 'off',
    showNavigationButtons: false,
    checkErrorsMode: 'onValueChanged',
    validateVisitedEmptyFields: true,
    elements: [question],
  }), [question]);

  return (
    <details className="fq-question-preview" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Tester cette question</summary>
      {open && <SurveyView schema={schema} />}
    </details>
  );
}
