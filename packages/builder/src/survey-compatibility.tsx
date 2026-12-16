import { useEditorLocalization } from './editor-localization.js';
import { formatEditorMessage } from './editor-message.js';
import { useDeferredValue, useMemo } from 'react';
import { getRules, lintSurvey } from 'survey-core/linter';
import type { LintSeverity } from 'survey-core/linter';
import type { SurveyObject } from './question-types.js';
import { documentEndings, type Ending } from './survey-endings.js';
import { splitSurveyDocument } from './survey-document.js';

const unknownElement = 'element/unknown-type';
const unknownProperty = 'property/unknown';
const rules = Object.fromEntries(getRules().map(({ id, defaultSeverity }): [string, LintSeverity] => [
  id, id === unknownElement || id === unknownProperty ? defaultSeverity : 'off',
]));

export function inspectSurveyCompatibility(document: SurveyObject, t = formatEditorMessage, endings = documentEndings(document)) {
  const { definition } = splitSurveyDocument(document);
  const diagnostics = lintSurvey(definition, { rules }).findings.map(({ path, ruleId, elementType }) => ({
    path,
    message: ruleId === unknownElement
      ? t('Type « {0} » non enregistré dans SurveyJS. Le bloc est conservé dans le JSON et ignoré dans l’aperçu.', String(elementType))
      : t('Propriété inconnue de SurveyJS, conservée dans le JSON.'),
  }));
  for (const ending of endings) {
    // The compatibility report uses JSON indices, the designer uses positions.
    const path = ending.path.replace(/\[(\d+)\]/, (_, index) => '[' + (Number(index) - 1) + ']');
    if (ending.invalid) diagnostics.push({ path, message: t('Expression SurveyJS invalide.') });
    for (const name of ending.missing) diagnostics.push({ path, message: t('Référence introuvable dans le formulaire « {0} ».', name) });
    for (const name of ending.ambiguous) diagnostics.push({ path, message: t('Référence ambiguë « {0} ». Vérifiez les clés de réponse.', name) });
  }
  return diagnostics;
}

export function SurveyCompatibility({ document, endings }: { document: SurveyObject; endings: Ending[] }) {
  const { t } = useEditorLocalization();
  const deferredDocument = useDeferredValue(document);
  const deferredEndings = useDeferredValue(endings);
  const diagnostics = useMemo(() => inspectSurveyCompatibility(deferredDocument, t, deferredEndings), [deferredDocument, t, deferredEndings]);
  if (!diagnostics.length) return null;

  return (
    <details className="fq-survey-json-note fq-survey-compatibility">
      <summary>{t('Compatibilité SurveyJS ·')} {diagnostics.length} {diagnostics.length === 1 ? t('point à vérifier') : t('points à vérifier')}</summary>
      <ul>
        {diagnostics.map(({ path, message }) => (
          <li key={path + message}><code>{path}</code> · {message}</li>
        ))}
      </ul>
    </details>
  );
}
