import DOMPurify from 'dompurify';
import { useMemo, useState } from 'react';
import { Model } from 'survey-core';
import 'survey-core/i18n/french';
import { Survey } from 'survey-react-ui';
import type { SurveyElement } from './question-types.js';

class FormSurveyModel extends Model {
  override processHtml(html: string, reason?: string) {
    // SurveyJS expands answer placeholders inside processHtml.
    const processed = super.processHtml(html, reason);
    return DOMPurify.isSupported ? DOMPurify.sanitize(processed, { USE_PROFILES: { html: true } }) : '';
  }
}

export function SurveyView({ schema }: { schema: object }) {
  const model = useMemo(() => new FormSurveyModel(schema), [schema]);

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
      {open && <SurveyView schema={schema} />}
    </details>
  );
}
