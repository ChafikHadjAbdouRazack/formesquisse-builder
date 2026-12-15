import DOMPurify from 'dompurify';
import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Model, Serializer, surveyLocalization } from 'survey-core';
import type { CompleteEvent, ClearFilesEvent, DownloadFileEvent, ISurveyOptions, UploadFilesEvent } from 'survey-core';
import 'survey-core/i18n/french';
import { Survey } from 'survey-react-ui';
import { useEditorLocalization } from './editor-localization.js';
import type { SurveyElement, SurveyObject } from './question-types.js';
import { fileMessages } from './question-types.js';
import type { FormesquisseDestination } from './survey-document.js';
import { isAvailableDestination, splitSurveyDocument, surveyDestinationKey, surveyThemeKey } from './survey-document.js';
import { getRenderableTheme } from './survey-theme.js';
import { getOpeningLocale } from './survey-translations.js';
import type { FormesquisseTheme } from './survey-theme.js';

// SurveyJS 3.3 defines these localized captions on the model but omits several from its JSON serializer.
for (const name of Object.keys(fileMessages)) {
  if (!Serializer.findProperty('file', name)) {
    Serializer.addProperty('file', {
      name: `${name}:text`, serializationProperty: `loc${name[0].toUpperCase()}${name.slice(1)}`,
    });
  }
}

class FormSurveyModel extends Model {
  override getLocale() {
    // SurveyJS represents its default locale as an empty string. Resolve the explicit language before the JSON fallback.
    return super.getLocale() || surveyLocalization.defaultLocale;
  }

  override processHtml(html: string, reason?: string) {
    // SurveyJS expands answer placeholders inside processHtml.
    const processed = super.processHtml(html, reason);
    return DOMPurify.isSupported ? DOMPurify.sanitize(processed, { USE_PROFILES: { html: true } }) : '';
  }
}

export interface FormesquisseAttachmentHandlers {
  onUploadFiles?: (model: Model, event: UploadFilesEvent) => void;
  onDownloadFile?: (model: Model, event: DownloadFileEvent) => void;
  onClearFiles?: (model: Model, event: ClearFilesEvent) => void;
}

export function isWebUrl(value: string, base = 'https://example.test/') {
  try {
    const { protocol } = new URL(value, base);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

export function createSurveyModel(schema: object, theme?: FormesquisseTheme, options?: ISurveyOptions) {
  const { definition, theme: documentTheme } = splitSurveyDocument(schema as SurveyObject);
  const model = new FormSurveyModel(definition, options);
  model.onNavigateToUrl.add((_, event) => {
    if (event.url && !isWebUrl(event.url, globalThis.document?.baseURI)) event.allow = false;
  });
  const appearance = getRenderableTheme(theme ?? documentTheme);
  const headerView = appearance?.headerView ?? (appearance?.header ? 'advanced' : model.headerView);
  const logoPlacement = model.logoPosition === 'right' ? { logoPositionX: 'right' as const }
    : model.logoPosition === 'bottom' ? { logoPositionY: 'bottom' as const } : undefined;
  if (logoPlacement && headerView === 'advanced') {
    // The advanced header places its logo on a grid. Use the form setting as its default placement.
    model.applyTheme({ ...appearance, header: { ...logoPlacement, ...appearance?.header } });
  } else if (appearance) {
    model.applyTheme(appearance);
  }
  return model;
}

function readPreviewFile(file: File) {
  return new Promise<{ file: File; content: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file, content: reader.result as string });
    reader.onerror = reader.onabort = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function createPreviewSurveyModel(schema: object) {
  const {
    cookieName: _cookie, surveyId: _survey, surveyPostId: _post,
    navigateToUrl: _redirect, navigateToUrlOnCondition: _conditionalRedirect, ...definition
  } = schema as SurveyObject;
  return createSurveyModel(definition, undefined, { events: {
    onUploadFiles: (_, { files, callback }) => {
      void Promise.all(files.map(readPreviewFile)).then(
        (attachments) => callback(attachments),
        () => callback('error', 'La pièce jointe de test n’a pas pu être lue.'),
      );
    },
  } });
}

export type FormesquisseSubmitHandler = (
  answers: Record<string, unknown>, context: { submissionId: string; destinationId?: string },
) => Promise<void>;

type SubmissionState = 'idle' | 'pending' | 'success' | { retry: () => void; unavailable?: boolean };

export function bindSubmission(
  model: Model, getHandler: () => FormesquisseSubmitHandler | undefined, setState: (state: SubmissionState) => void,
  destinationId?: unknown, getDestinations: () => readonly FormesquisseDestination[] = () => [],
) {
  let active = true;

  // onComplete receives the final data after hidden values are cleared and calculations run.
  function complete(sender: Model, event: CompleteEvent) {
    event.showSaveInProgress();
    // The host owns delivery. Defer the completion cookie and SurveyJS redirect until success.
    sender.surveyPostId = '';
    const cookie = sender.cookieName;
    sender.cookieName = '';
    const answers = structuredClone(sender.data);
    const submissionId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, '0')).join('');
    let submit = getHandler();
    let sending = false;
    async function send() {
      if (!active || sending) return;
      submit ??= getHandler();
      if (!submit || (destinationId !== undefined && !isAvailableDestination(destinationId, getDestinations()))) {
        setState({ retry: send, unavailable: true });
        return;
      }
      sending = true;
      setState('pending');
      try {
        await submit(structuredClone(answers), typeof destinationId === 'string' ? { submissionId, destinationId } : { submissionId });
      } catch {
        sending = false;
        if (active) setState({ retry: send });
        return;
      }
      if (!active) return;
      sender.cookieName = cookie;
      sender.setCookie();
      setState('success');
      event.showSaveSuccess();
      event.clearSaveMessages();
    }
    void send();
  }

  model.onComplete.add(complete);
  return () => {
    active = false;
    model.onComplete.remove(complete);
  };
}

// SurveyJS normalizes its default language to an empty string on the model.
export function isEnglishForm(schema: object) {
  const { locale } = schema as SurveyObject;
  return typeof locale === 'string' && /^en(?:-|$)/i.test(locale);
}

function SubmittingSurvey({ model, onSubmit, destinationId, destinations = [], english }: {
  english: boolean;
  model: Model;
  onSubmit?: FormesquisseSubmitHandler;
  destinationId?: unknown;
  destinations?: readonly FormesquisseDestination[];
}) {
  const [state, setState] = useState<SubmissionState>('idle');
  const handler = useRef(onSubmit);
  const available = useRef(destinations);
  useLayoutEffect(() => {
    handler.current = onSubmit;
    available.current = destinations;
  }, [onSubmit, destinations]);

  useLayoutEffect(() => {
    setState('idle');
    return bindSubmission(model, () => handler.current, setState, destinationId, () => available.current);
  }, [model, destinationId]);

  const failed = typeof state === 'object';
  return (
    <>
      <div hidden={state === 'pending' || failed}><Survey model={model} /></div>
      {state === 'pending' && <p role="status">{english ? 'Sending…' : 'Envoi en cours…'}</p>}
      {failed && (
        <div>
          <p role="alert">{state.unavailable
            ? (english ? 'Response destination unavailable. Nothing was sent.' : 'Destination des réponses indisponible. Aucun envoi effectué.')
            : (english ? 'Submission failed. Your answers are saved for another attempt.' : 'L’envoi a échoué. Vos réponses sont conservées pour une nouvelle tentative.')}</p>
          <button type="button" autoFocus onClick={state.retry}>{english ? 'Try again' : 'Réessayer'}</button>
        </div>
      )}
      {state === 'success' && !model.showCompletePage && <p role="status">{english ? 'Responses sent.' : 'Réponses envoyées.'}</p>}
    </>
  );
}

const AdditionalLocales = lazy(() => import('./additional-locales.js'));

export function SurveyLocales({ locales, children }: { locales: string[]; children: ReactNode }) {
  const { t } = useEditorLocalization();
  if (locales.every(code => code === 'fr' || code === 'en')) return children;
  return (
    <Suspense fallback={<p role="status">{t('Chargement…')}</p>}>
      <AdditionalLocales>{children}</AdditionalLocales>
    </Suspense>
  );
}

interface SurveyViewProps {
  destinations?: readonly FormesquisseDestination[];
  schema: object;
  theme?: FormesquisseTheme;
  attachmentHandlers?: FormesquisseAttachmentHandlers;
  onSubmit?: FormesquisseSubmitHandler;
  preview?: boolean;
}

export function SurveyView(props: SurveyViewProps) {
  return (
    <SurveyLocales locales={[getOpeningLocale(props.schema as SurveyObject)]}>
      <LoadedSurveyView {...props} />
    </SurveyLocales>
  );
}

function LoadedSurveyView({ schema, theme, attachmentHandlers, onSubmit, destinations, preview = false }: SurveyViewProps) {
  const { onUploadFiles, onDownloadFile, onClearFiles } = attachmentHandlers ?? {};
  const model = useMemo(() => preview ? createPreviewSurveyModel(schema) : createSurveyModel(schema, theme),
    [schema, theme, preview]);

  // Rebind file events independently of the respondent's model and pending submission.
  useLayoutEffect(() => {
    if (preview) return;
    if (onUploadFiles) model.onUploadFiles.add(onUploadFiles);
    if (onDownloadFile) model.onDownloadFile.add(onDownloadFile);
    if (onClearFiles) model.onClearFiles.add(onClearFiles);
    return () => {
      if (onUploadFiles) model.onUploadFiles.remove(onUploadFiles);
      if (onDownloadFile) model.onDownloadFile.remove(onDownloadFile);
      if (onClearFiles) model.onClearFiles.remove(onClearFiles);
    };
  }, [model, preview, onUploadFiles, onDownloadFile, onClearFiles]);

  const destinationId = (schema as SurveyObject)[surveyDestinationKey];
  if (!preview && (onSubmit || destinationId !== undefined)) {
    return <SubmittingSurvey english={isEnglishForm(schema)} model={model} onSubmit={onSubmit} destinationId={destinationId} destinations={destinations} />;
  }
  const survey = <Survey model={model} />;
  return preview ? <div className="fq-survey-scope" dir={model.localeDir ?? 'ltr'} lang={model.rootLang}>{survey}</div> : survey;
}

export function QuestionPreview({ questions, calculatedValues, locale, theme }: {
  questions: SurveyElement[];
  calculatedValues?: unknown;
  locale: string;
  theme: unknown;
}) {
  const { t } = useEditorLocalization();
  const [open, setOpen] = useState(false);
  const schema = useMemo(() => ({
    locale,
    [surveyThemeKey]: theme,
    showQuestionNumbers: 'off',
    showNavigationButtons: false,
    checkErrorsMode: 'onValueChanged',
    validateVisitedEmptyFields: true,
    elements: structuredClone(questions),
    ...(Array.isArray(calculatedValues) ? { calculatedValues: structuredClone(calculatedValues) } : {}),
  }), [questions, calculatedValues, locale, theme]);

  return (
    <details className="fq-question-preview" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{questions.length > 1 ? t('Tester la condition') : t('Tester cette question')}</summary>
      {open && <SurveyView schema={schema} preview />}
    </details>
  );
}
