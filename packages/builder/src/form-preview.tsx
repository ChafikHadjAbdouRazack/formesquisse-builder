import { useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Survey } from 'survey-react-ui';
import { useEditorLocalization } from './editor-localization.js';
import type { SurveyObject } from './question-types.js';
import { getOpeningLocale, localeLabel } from './survey-translations.js';
import { createPreviewSurveyModel } from './survey-view.js';

const profiles = [
  { label: 'Bureau', shortSide: 800, longSide: 1280, orientation: 'landscape' },
  { label: 'Tablette', shortSide: 768, longSide: 1024, orientation: 'portrait' },
  { label: 'Mobile', shortSide: 390, longSide: 844, orientation: 'portrait' },
] as const;

const orientations = [
  { value: 'portrait', label: 'Portrait' },
  { value: 'landscape', label: 'Paysage' },
] as const;

export function FormPreview({ schema, locales, onClose }: { schema: SurveyObject; locales: string[]; onClose: () => void }) {
  const { locale: editorLocale, t } = useEditorLocalization();
  const headingId = useId();
  const answersId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<(typeof profiles)[number]>(profiles[0]);
  const [orientation, setOrientation] = useState<(typeof orientations)[number]['value']>();
  const [inspecting, setInspecting] = useState(false);
  const [model, setModel] = useState(() => {
    const initialModel = createPreviewSurveyModel(schema);
    initialModel.locale = getOpeningLocale(schema);
    return initialModel;
  });
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const previewLocales = useMemo(() => {
    const usedLocales = model.getUsedLocales();
    if (usedLocales.length < 2) return locales;
    return [...new Set([...locales, ...usedLocales.map((code) => code || getOpeningLocale({}))])];
  }, [model, locales]);

  useLayoutEffect(() => {
    const properties = ['activePage', 'state'];
    model.registerPropertyChangedHandlers(properties, refresh, 'formesquissePreview');
    const events = [model.onPageVisibleChanged, model.onValueChanged, model.onVariableChanged, model.onComplete];
    for (const event of events) event.add(refresh);
    refresh();
    return () => {
      model.unregisterPropertyChangedHandlers(properties, 'formesquissePreview');
      for (const event of events) event.remove(refresh);
    };
  }, [model]);

  const activePage = model.activePage;
  const state = model.state;

  useLayoutEffect(() => {
    frame.current?.scrollTo(0, 0);
  }, [model, activePage, state]);

  useLayoutEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      heading.current?.focus();
    }
  }, []);

  const pages = model.visiblePages;
  const locale = model.getLocale();
  const activeOrientation = orientation ?? profile.orientation;
  const portrait = activeOrientation === 'portrait';
  const width = portrait ? profile.shortSide : profile.longSide;
  const height = portrait ? profile.longSide : profile.shortSide;
  const answers = inspecting ? JSON.stringify(model.data, null, 2) : '';

  function resetAnswers() {
    const nextModel = createPreviewSurveyModel(schema);
    nextModel.locale = locale;
    setModel(nextModel);
  }

  return (
    <dialog className="fq-preview-dialog" ref={dialog} aria-labelledby={headingId} onClose={onClose}>
      <header className="fq-preview-header">
        <h2 id={headingId} tabIndex={-1} ref={heading}>{t('Aperçu du formulaire')}</h2>
        <div className="fq-editor-actions">
          <button className="fq-editor-button" type="button" aria-expanded={inspecting} aria-controls={answersId}
            onClick={() => setInspecting((open) => !open)}>
            {t('Réponses de test')}
          </button>
          <button className="fq-editor-button" type="button" onClick={resetAnswers}>
            {t('Réinitialiser les réponses')}
          </button>
          <button className="fq-editor-button" type="button" onClick={() => dialog.current?.close()}>
            {t('Revenir à l’éditeur')}
          </button>
        </div>
      </header>
      <div className="fq-preview-toolbar">
        <fieldset className="fq-preview-modes">
          <legend>{t('Profil d’écran')}</legend>
          <div className="fq-editor-actions">
            {profiles.map((option) => (
              <button className="fq-editor-button" type="button" key={t(option.label)}
                aria-pressed={profile === option} onClick={() => setProfile(option)}>
                {t(option.label)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="fq-preview-modes">
          <legend>{t('Orientation')}</legend>
          <div className="fq-editor-actions">
            {orientations.map((option) => (
              <button className="fq-editor-button" type="button" key={option.value}
                aria-pressed={activeOrientation === option.value} onClick={() => setOrientation(option.value)}>
                {t(option.label)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="fq-editor-fields">
          <label>
            {t('Page de l’aperçu')}
            <select value={activePage?.id ?? ''} disabled={state !== 'running' || pages.length < 2} onChange={(event) => {
              const select = event.currentTarget;
              select.focus({ preventScroll: true });
              const page = model.visiblePages.find(({ id }) => id === select.value);
              if (page && model.state === 'running') model.currentPage = page;
            }}>
              {!activePage && <option value="">{t('Aucune page disponible')}</option>}
              {activePage && !pages.includes(activePage) && (
                <option value={activePage.id}>{activePage.title || activePage.name}</option>
              )}
              {pages.map((page) => <option key={page.id} value={page.id}>{page.title || page.name}</option>)}
            </select>
          </label>
        </div>
        {previewLocales.length > 1 && (
          <div className="fq-editor-fields">
            <label>
              {t('Langue de l’aperçu')}
              <select value={locale} onChange={(event) => {
                const select = event.currentTarget;
                // Commit the active answer before SurveyJS changes the localized input.
                select.focus({ preventScroll: true });
                model.locale = select.value;
                refresh();
              }}>
                {previewLocales.map((code) => <option key={code} value={code}>{localeLabel(code, editorLocale)}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      <div className="fq-preview-content" data-inspecting={inspecting || undefined}>
        <section className="fq-preview-answers" id={answersId} aria-label={t('Réponses de test')} hidden={!inspecting}>
          <h3>{t('Réponses de test')}</h3>
          {answers === '{}' ? <p>{t('Aucune réponse de test.')}</p> : <pre tabIndex={0}>{answers}</pre>}
        </section>
        <div className="fq-preview-stage">
          <div className="fq-preview-form fq-survey-scope" dir={model.localeDir ?? 'ltr'} lang={model.rootLang} ref={frame} style={{ maxWidth: width, height }}>
            <Survey model={model} />
          </div>
        </div>
      </div>
    </dialog>
  );
}
