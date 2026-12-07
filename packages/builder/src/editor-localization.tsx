import { createContext, useContext, useMemo } from 'react';
import { formatEditorMessage } from './editor-message.js';
import type { TranslateEditorMessage } from './editor-message.js';
import { englishMessages } from './editor-messages.en.js';

export type FormesquisseEditorDictionary = Readonly<Record<string, string>>;
export type FormesquisseEditorDirection = 'ltr' | 'rtl';

function createTranslator(locale: string, messages?: FormesquisseEditorDictionary): TranslateEditorMessage {
  const defaults = locale.split('-')[0].toLowerCase() === 'en' ? englishMessages : undefined;

  return (message, ...values) => {
    const text = (messages && Object.hasOwn(messages, message) ? messages[message] : undefined)
      ?? defaults?.[message] ?? message;
    return formatEditorMessage(text, ...values);
  };
}

export const EditorLocalization = createContext({ locale: 'fr', t: createTranslator('fr') });

export function useEditorLocalization() {
  return useContext(EditorLocalization);
}

export function useEditorLanguage(requestedLocale: string | undefined, messages?: FormesquisseEditorDictionary) {
  return useMemo(() => {
    let locale = 'fr';
    try {
      locale = Intl.getCanonicalLocales(requestedLocale?.trim() || 'fr')[0] ?? locale;
    } catch {
      // An invalid language tag falls back to French.
    }
    return { locale, t: createTranslator(locale, messages) };
  }, [requestedLocale, messages]);
}
