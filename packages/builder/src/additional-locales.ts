// Register the full SurveyJS catalogue before rendering a translated form.
import 'survey-core/survey.i18n';
import type { ReactNode } from 'react';

export default function AdditionalLocales({ children }: { children: ReactNode }) {
  return children;
}
