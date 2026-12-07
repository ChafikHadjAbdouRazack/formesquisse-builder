import { useDeferredValue, useMemo } from 'react';
import { getRules, lintSurvey } from 'survey-core/linter';
import type { LintSeverity } from 'survey-core/linter';
import type { SurveyObject } from './question-types.js';
import { splitSurveyDocument } from './survey-document.js';

const unknownElement = 'element/unknown-type';
const unknownProperty = 'property/unknown';
const rules = Object.fromEntries(getRules().map(({ id, defaultSeverity }): [string, LintSeverity] => [
  id, id === unknownElement || id === unknownProperty ? defaultSeverity : 'off',
]));

export function inspectSurveyCompatibility(document: SurveyObject) {
  const { definition } = splitSurveyDocument(document);
  return lintSurvey(definition, { rules }).findings.map(({ path, ruleId, elementType }) => ({
    path,
    message: ruleId === unknownElement
      ? `Type « ${elementType} » non enregistré dans SurveyJS. Le bloc est conservé dans le JSON et ignoré dans l’aperçu.`
      : 'Propriété inconnue de SurveyJS, conservée dans le JSON.',
  }));
}

export function SurveyCompatibility({ document }: { document: SurveyObject }) {
  const deferredDocument = useDeferredValue(document);
  const diagnostics = useMemo(() => inspectSurveyCompatibility(deferredDocument), [deferredDocument]);
  if (!diagnostics.length) return null;

  return (
    <details className="fq-survey-json-note fq-survey-compatibility">
      <summary>Compatibilité SurveyJS · {diagnostics.length} {diagnostics.length === 1 ? 'point à vérifier' : 'points à vérifier'}</summary>
      <ul>
        {diagnostics.map(({ path, message }) => (
          <li key={path}><code>{path}</code> · {message}</li>
        ))}
      </ul>
    </details>
  );
}
