import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { SurveyObject } from './question-types.js';
import { getOpeningLocale, localeLabel } from './survey-translations.js';
import { SurveyView } from './survey-view.js';

export function FormPreview({ schema, locales, onClose }: { schema: SurveyObject; locales: string[]; onClose: () => void }) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [mobile, setMobile] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [locale, setLocale] = useState(() => getOpeningLocale(schema));

  useLayoutEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      heading.current?.focus();
    }
  }, []);

  return (
    <dialog className="fq-preview-dialog" ref={dialog} aria-labelledby={headingId} onClose={onClose}>
      <header className="fq-preview-header">
        <h2 id={headingId} tabIndex={-1} ref={heading}>Aperçu du formulaire</h2>
        <div className="fq-editor-actions">
          {locales.length > 1 && (
            <div className="fq-editor-fields fq-preview-language">
              <select aria-label="Langue de l’aperçu" value={locale} onChange={(event) => {
                const select = event.currentTarget;
                // Let SurveyJS commit the active answer before changing how its input is rendered.
                select.focus({ preventScroll: true });
                setLocale(select.value);
              }}>
                {locales.map((code) => <option key={code} value={code}>{localeLabel(code)}</option>)}
              </select>
            </div>
          )}
          <div className="fq-preview-modes" role="group" aria-label="Largeur de l’aperçu">
            <button className="fq-editor-button" type="button" aria-pressed={!mobile} onClick={() => setMobile(false)}>
              Bureau
            </button>
            <button className="fq-editor-button" type="button" aria-pressed={mobile} onClick={() => setMobile(true)}>
              Mobile
            </button>
          </div>
          <button className="fq-editor-button" type="button" onClick={() => setAttempt((current) => current + 1)}>
            Réinitialiser les réponses
          </button>
          <button className="fq-editor-button" type="button" onClick={() => dialog.current?.close()}>
            Revenir à l’éditeur
          </button>
        </div>
      </header>
      <div className="fq-preview-stage">
        <div className="fq-preview-form" data-mobile={mobile || undefined}>
          <SurveyView key={attempt} schema={schema} locale={locale} />
        </div>
      </div>
    </dialog>
  );
}
