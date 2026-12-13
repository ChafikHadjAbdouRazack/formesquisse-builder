import { useLayoutEffect, useRef, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import type { SurveyObject } from './question-types.js';
import { surveyThemeKey } from './survey-document.js';
import type { FormesquisseTheme } from './survey-theme.js';

export interface FormesquisseSaveContext {
  target: 'document' | 'theme';
  revision: number;
  signal: AbortSignal;
}

type Writer<T> = (value: T, context: FormesquisseSaveContext) => void | Promise<void>;

export interface FormesquissePersistence {
  saveDocument: Writer<SurveyObject>;
  saveTheme?: Writer<FormesquisseTheme | undefined>;
  autoSaveDelay?: number;
  onError?: (error: unknown, context: FormesquisseSaveContext) => void;
}

type State = 'initial' | 'dirty' | 'saving' | 'saved' | 'error';

const messages = {
  document: {
    dirty: 'Brouillon modifié', saving: 'Enregistrement en cours…', saved: 'Brouillon enregistré',
    error: 'Échec de l’enregistrement du brouillon.', action: 'Enregistrer le brouillon', retry: 'Réessayer',
  },
  theme: {
    dirty: 'Thème modifié', saving: 'Enregistrement du thème…', saved: 'Thème enregistré',
    error: 'Échec de l’enregistrement du thème.', action: 'Enregistrer le thème', retry: 'Réessayer pour le thème',
  },
};

interface Options {
  persistence: FormesquissePersistence;
  readOnly: boolean;
}

function SaveControl<T>({ target, value, write, persistence, readOnly }: Options & {
  target: FormesquisseSaveContext['target'];
  value: T;
  write: Writer<T>;
}) {
  const { t } = useEditorLocalization();
  const [state, setState] = useState<State>('initial');
  const active = useRef<AbortController | undefined>(undefined);
  const revision = useRef(0);
  // History can recreate an unchanged theme or definition during undo and import.
  const content = JSON.stringify(value);
  const previous = useRef(content);
  const delay = persistence.autoSaveDelay;

  useLayoutEffect(() => {
    if (previous.current === content) return;
    previous.current = content;
    active.current?.abort();
    setState(current => current === 'error' && delay === undefined ? 'error' : 'dirty');
  }, [content, delay]);

  useLayoutEffect(() => () => active.current?.abort(), []);

  async function save() {
    if (readOnly || (state !== 'dirty' && state !== 'error')) return;
    const controller = new AbortController();
    active.current = controller;
    const context = { target, revision: ++revision.current, signal: controller.signal };
    setState('saving');
    try {
      await write(structuredClone(value), context);
      if (!controller.signal.aborted) setState('saved');
    } catch (error) {
      if (controller.signal.aborted) return;
      setState('error');
      persistence.onError?.(error, context);
    } finally {
      if (active.current === controller) active.current = undefined;
    }
  }

  // Inline host callbacks may change on every render without restarting the timer.
  const latest = useRef(save);
  useLayoutEffect(() => { latest.current = save; });
  useLayoutEffect(() => {
    if (readOnly || state !== 'dirty' || delay === undefined) return;
    const timer = setTimeout(() => void latest.current(), delay);
    return () => clearTimeout(timer);
  }, [content, state, delay, readOnly]);

  const labels = messages[target];
  const enabled = !readOnly && (state === 'dirty' || state === 'error');
  return (
    <div className="fq-save-status" data-state={state}>
      <span role="status">{state !== 'initial' && t(labels[state])}</span>
      <button type="button" className="fq-editor-button" aria-disabled={!enabled} onClick={save}>
        {t(state === 'error' ? labels.retry : labels.action)}
      </button>
    </div>
  );
}

export function EditorSave({ document, ...options }: Options & { document: SurveyObject }) {
  const { saveDocument, saveTheme } = options.persistence;
  const { [surveyThemeKey]: theme, ...definition } = document;
  return (
    <>
      <SaveControl {...options} target="document" write={saveDocument} value={saveTheme ? definition : document} />
      {saveTheme && <SaveControl {...options} target="theme" write={saveTheme} value={theme as FormesquisseTheme | undefined} />}
    </>
  );
}
