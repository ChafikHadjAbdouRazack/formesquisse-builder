import { useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { PanelModel, Question, QuestionPanelDynamicModel } from 'survey-core';
import type { IElement, Model } from 'survey-core';
import { Survey } from 'survey-react-ui';
import type { FormesquissePreviewConfiguration } from './editor-configuration.js';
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

const zoomLevels = [50, 75, 100, 125, 150];

export function FormPreview({ schema, locales, configuration = {}, onPreviewModel, onClose }: {
  onPreviewModel?: (model: Model) => void;
  schema: SurveyObject;
  locales: string[];
  configuration?: FormesquissePreviewConfiguration;
  onClose: () => void;
}) {
  const { locale: editorLocale, t } = useEditorLocalization();
  const { inspectHiddenElements = true, zoom: allowZoom = true, pageNavigation = 'select' } = configuration;
  const headingId = useId();
  const answersId = useId();
  const hiddenId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<(typeof profiles)[number]>(profiles[0]);
  const [orientation, setOrientation] = useState<(typeof orientations)[number]['value']>();
  const [sidePanel, setSidePanel] = useState<'answers' | 'hidden'>();
  const [zoom, setZoom] = useState(100);
  const [model, setModel] = useState(() => {
    const initialModel = createPreviewSurveyModel(schema);
    initialModel.locale = getOpeningLocale(schema);
    return initialModel;
  });
  const reportedModel = useRef<Model | undefined>(undefined);
  useLayoutEffect(() => {
    if (reportedModel.current === model) return;
    reportedModel.current = model;
    onPreviewModel?.(model);
  }, [model, onPreviewModel]);
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const previewLocales = useMemo(() => {
    const usedLocales = model.getUsedLocales();
    if (usedLocales.length < 2) return locales;
    return [...new Set([...locales, ...usedLocales.map((code) => code || getOpeningLocale({}))])];
  }, [model, locales]);

  useLayoutEffect(() => {
    const properties = ['activePage', 'state'];
    model.registerPropertyChangedHandlers(properties, refresh, 'formesquissePreview');
    const events = [
      model.onPageVisibleChanged, model.onValueChanged, model.onVariableChanged, model.onComplete,
      model.onQuestionVisibleChanged, model.onPanelVisibleChanged, model.onDynamicPanelAdded, model.onDynamicPanelRemoved,
    ];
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
  const inspectingAnswers = sidePanel === 'answers';
  const inspectingHidden = inspectHiddenElements && sidePanel === 'hidden';
  const answers = inspectingAnswers ? JSON.stringify(model.data, null, 2) : '';
  const scale = allowZoom ? zoom / 100 : 1;
  const activePageIndex = activePage ? pages.indexOf(activePage) : -1;
  const previousPage = activePageIndex > 0 ? pages[activePageIndex - 1] : undefined;
  const nextPage = activePageIndex >= 0 ? pages[activePageIndex + 1] : undefined;

  function resetAnswers() {
    const nextModel = createPreviewSurveyModel(schema);
    nextModel.locale = locale;
    setModel(nextModel);
  }

  // The native close event is deferred. Restore focus before another key can move it.
  function close() {
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog className="fq-preview-dialog" ref={dialog} aria-labelledby={headingId} onCancel={event => { event.preventDefault(); close(); }}>
      <header className="fq-preview-header">
        <h2 id={headingId} tabIndex={-1} ref={heading}>{t('Aperçu du formulaire')}</h2>
        <div className="fq-editor-actions">
          <button className="fq-editor-button" type="button" aria-expanded={inspectingAnswers} aria-controls={answersId}
            onClick={() => setSidePanel(inspectingAnswers ? undefined : 'answers')}>
            {t('Réponses de test')}
          </button>
          {inspectHiddenElements && (
            <button className="fq-editor-button" type="button" aria-expanded={inspectingHidden} aria-controls={hiddenId}
              onClick={() => setSidePanel(inspectingHidden ? undefined : 'hidden')}>
              {t(inspectingHidden ? 'Revenir au mode répondant' : 'Inspecter les éléments masqués')}
            </button>
          )}
          <button className="fq-editor-button" type="button" onClick={resetAnswers}>
            {t('Réinitialiser les réponses')}
          </button>
          <button className="fq-editor-button" type="button" onClick={close}>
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
        {allowZoom && <div className="fq-editor-fields">
          <label>
            {t('Zoom')}
            <select value={zoom} onChange={(event) => setZoom(Number(event.currentTarget.value))}>
              {zoomLevels.map((level) => <option key={level} value={level}>{t('{0} %', level)}</option>)}
            </select>
          </label>
        </div>}
        {pageNavigation === 'select' && <div className="fq-editor-fields">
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
        </div>}
        {pageNavigation === 'stepper' && (
          <fieldset className="fq-preview-modes">
            <legend>{t('Page de l’aperçu')}</legend>
            <div className="fq-preview-page-steps">
              <button className="fq-editor-button" type="button" aria-label={t('Page d’aperçu précédente')}
                disabled={state !== 'running' || !previousPage}
                onClick={() => { if (previousPage) model.currentPage = previousPage; }}>
                <span aria-hidden="true">‹</span>
              </button>
              <span aria-live="polite">{activePage?.title || activePage?.name || t('Aucune page disponible')}</span>
              <button className="fq-editor-button" type="button" aria-label={t('Page d’aperçu suivante')}
                disabled={state !== 'running' || !nextPage}
                onClick={() => { if (nextPage) model.currentPage = nextPage; }}>
                <span aria-hidden="true">›</span>
              </button>
            </div>
          </fieldset>
        )}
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
      <div className="fq-preview-content" data-inspecting={inspectingAnswers || inspectingHidden || undefined}>
        <section className="fq-preview-answers" id={answersId} aria-label={t('Réponses de test')} hidden={!inspectingAnswers}>
          <h3>{t('Réponses de test')}</h3>
          {answers === '{}' ? <p>{t('Aucune réponse de test.')}</p> : <pre tabIndex={0}>{answers}</pre>}
        </section>
        <section className="fq-preview-answers" id={hiddenId} aria-label={t('Éléments masqués')} hidden={!inspectingHidden}>
          {inspectingHidden && <HiddenElements model={model} />}
        </section>
        <div className="fq-preview-stage">
          <div className="fq-preview-form fq-survey-scope" dir={model.localeDir ?? 'ltr'} lang={model.rootLang} ref={frame}
            style={{ maxWidth: width, height, zoom: scale }}>
            <Survey model={model} />
          </div>
        </div>
      </div>
    </dialog>
  );
}

function HiddenElements({ model }: { model: Model }) {
  const { t } = useEditorLocalization();
  const groups = model.pages.map((page) => {
    const items = [...hiddenItems(page.elements, !page.isVisible)];
    return { page, items };
  }).filter(({ page, items }) => !page.isVisible || items.length > 0);

  return (
    <>
      <h3>{t('Éléments masqués')}</h3>
      {groups.length === 0 ? <p>{t('Aucun élément masqué pour ces réponses.')}</p> : (
        <div className="fq-preview-hidden-list">
          {groups.map(({ page, items }) => (
            <div key={page.id}>
              <h4>{page.title || page.name}</h4>
              {!page.isVisible && <p>{t('Page masquée')} · <code>{page.name}</code></p>}
              {!page.isVisible && page.visibleIf && <code dir="ltr">{page.visibleIf}</code>}
              {items.length > 0 && <ul>
                {items.map(({ element, inherited, occurrence }) => (
                  <li key={element.id}>
                    <details>
                      <summary>{element.title || element.name}{occurrence && ` · ${occurrence}`}</summary>
                      <p><code>{element.name}</code> · <code>{element.getType()}</code></p>
                      {inherited && <p>{t('Masqué par un élément parent.')}</p>}
                      {element.visibleIf && <code dir="ltr">{element.visibleIf}</code>}
                    </details>
                  </li>
                ))}
              </ul>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function* hiddenItems(elements: IElement[], inherited: boolean, occurrence?: string): Generator<{
  element: PanelModel | Question;
  inherited: boolean;
  occurrence?: string;
}> {
  for (const element of elements) {
    const hidden = inherited || !element.isVisible;
    if (hidden && (element instanceof PanelModel || element instanceof Question)) {
      yield { element, inherited, occurrence };
    }
    if (element instanceof PanelModel) {
      yield* hiddenItems(element.elements, hidden, occurrence);
    } else if (element instanceof QuestionPanelDynamicModel) {
      for (const [index, panel] of element.panels.entries()) {
        const path = `${element.name}[${index + 1}]`;
        yield* hiddenItems(panel.elements, hidden || !panel.isVisible, occurrence ? `${occurrence} / ${path}` : path);
      }
    }
  }
}
