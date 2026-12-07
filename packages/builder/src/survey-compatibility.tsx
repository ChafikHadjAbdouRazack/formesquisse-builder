import { useEditorLocalization } from './editor-localization.js';
import { formatEditorMessage } from './editor-message.js';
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

export function inspectSurveyCompatibility(document: SurveyObject, t = formatEditorMessage) {
  const { definition } = splitSurveyDocument(document);
  return lintSurvey(definition, { rules }).findings.map(({ path, ruleId, elementType }) => ({
    path,
    message: ruleId === unknownElement
      ? t('Type « {0} » non enregistré dans SurveyJS. Le bloc est conservé dans le JSON et ignoré dans l’aperçu.', String(elementType))
      : t('Propriété inconnue de SurveyJS, conservée dans le JSON.'),
  }));
}

export function SurveyCompatibility({ document }: { document: SurveyObject }) {
  const { t } = useEditorLocalization();
  const deferredDocument = useDeferredValue(document);
  const diagnostics = useMemo(() => inspectSurveyCompatibility(deferredDocument, t), [deferredDocument, t]);
  if (!diagnostics.length) return null;

  return (
    <details className="fq-survey-json-note fq-survey-compatibility">
      <summary>{t('Compatibilité SurveyJS ·')} {diagnostics.length} {diagnostics.length === 1 ? t('point à vérifier') : t('points à vérifier')}</summary>
      <ul>
        {diagnostics.map(({ path, message }) => (
          <li key={path}><code>{path}</code> · {message}</li>
        ))}
      </ul>
    </details>
  );
}
