import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { surveyLocalization } from 'survey-core';
import { downloadText } from './json-download.js';
import type { SurveyDraft } from './survey-document.js';
import { exportTranslationCsv, importTranslationCsv, TranslationCsvError } from './survey-translations-csv.js';
import {
  canTranslate, configureSurveyLocales, fallbackLocale, getOpeningLocale, getSurveyLocales, getTranslationText,
  isSurveyLocale, localeLabel, updateSurveyTranslations,
} from './survey-translations.js';
import type { TranslationField, TranslationGroup } from './survey-translations.js';

export function SurveyTranslationsEditor({ draft, groups, onChange, onRemoveLocale, readOnly }: {
  draft: SurveyDraft;
  groups: TranslationGroup[];
  onChange: (next: SurveyDraft, fromInput?: boolean) => void;
  onRemoveLocale: (locale: string, next: SurveyDraft) => void;
  readOnly: boolean;
}) {
  const heading = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const latestDraft = useRef(draft);
  const importAttempt = useRef(0);
  const [locale, setLocale] = useState(fallbackLocale);
  const [candidate, setCandidate] = useState('');
  const [groupId, setGroupId] = useState('');
  const [feedback, setFeedback] = useState<{ message: string; error?: true }>();
  const fields = useMemo(() => groups.flatMap((group) => group.fields), [groups]);
  const locales = getSurveyLocales(draft, fields);
  const opening = getOpeningLocale(draft.properties);
  const activeLocale = locales.includes(locale) ? locale : fallbackLocale;
  const activeGroup = groups.find(({ id }) => id === groupId) ?? groups[0];
  const otherLocales = surveyLocalization.getLocales().filter((code) => isSurveyLocale(code) && !locales.includes(code))
    .map((code) => ({ code, label: localeLabel(code) })).sort((a, b) => a.label.localeCompare(b.label, 'fr'));

  useLayoutEffect(() => {
    latestDraft.current = draft;
  }, [draft]);

  useLayoutEffect(() => {
    if (readOnly) importAttempt.current += 1;
  }, [readOnly]);

  function addLocale() {
    if (!otherLocales.some(({ code }) => code === candidate)) return;
    onChange(configureSurveyLocales(draft, [candidate]));
    setLocale(candidate);
    setCandidate('');
    setFeedback(undefined);
  }

  function changeOpening(code: string) {
    const next = configureSurveyLocales(draft, [opening]);
    onChange({ ...next, properties: { ...next.properties, locale: code } });
    setFeedback(undefined);
  }

  function removeLocale() {
    if (activeLocale === fallbackLocale || activeLocale === opening) return;
    const updates = fields.map((field) => ({ field, locale: activeLocale, text: '' }));
    const next = updateSurveyTranslations(draft, updates);
    onRemoveLocale(activeLocale, configureSurveyLocales(next, [], activeLocale));
    setFeedback(undefined);
  }

  function changeText(field: TranslationField, text: string) {
    const next = updateSurveyTranslations(draft, [{ field, locale: activeLocale, text }]);
    if (next === draft) return;
    onChange(activeLocale === fallbackLocale || activeLocale === opening ? next : configureSurveyLocales(next, [activeLocale]), true);
    setFeedback(undefined);
  }

  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || readOnly) return;

    const attempt = ++importAttempt.current;
    setFeedback(undefined);
    try {
      const text = await file.text();
      if (attempt !== importAttempt.current) return;
      if (latestDraft.current !== draft) throw new TranslationCsvError('Le brouillon a changé pendant la lecture du CSV. Relancez l’import.');
      const next = importTranslationCsv(draft, fields, text);
      onChange(next);
      setFeedback({ message: next === draft ? 'Le CSV correspond aux traductions du brouillon.' : `Traductions importées depuis « ${file.name} ».` });
    } catch (error) {
      if (attempt !== importAttempt.current) return;
      const message = error instanceof TranslationCsvError ? error.message : 'Le fichier CSV n’a pas pu être lu.';
      setFeedback({ error: true, message: `${message} Le brouillon est intact.` });
    }
  }

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel" aria-labelledby={`${heading}-languages`}>
        <h2 id={`${heading}-languages`}>Langues du formulaire</h2>
        <div className="fq-editor-fields">
          <label>
            Langue d’ouverture
            <select value={opening} disabled={readOnly} onChange={(event) => changeOpening(event.currentTarget.value)}>
              {locales.map((code) => <option key={code} value={code}>{localeLabel(code)}</option>)}
            </select>
          </label>
          <label>
            Ajouter une langue
            <select value={candidate} disabled={readOnly} onChange={(event) => setCandidate(event.currentTarget.value)}>
              <option value="">Choisir une langue</option>
              {otherLocales.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="fq-editor-button" disabled={readOnly || !candidate} onClick={addLocale}>Ajouter la langue</button>
          <input ref={fileInput} type="file" accept=".csv,text/csv" hidden disabled={readOnly} onChange={importCsv} />
          <div className="fq-editor-actions fq-translation-csv" role="group" aria-label="Échange CSV">
            <button type="button" className="fq-editor-button" disabled={readOnly} onClick={() => fileInput.current?.click()}>Importer le CSV</button>
            <button type="button" className="fq-editor-button" disabled={!fields.length} onClick={() => {
              downloadText('traductions.csv', exportTranslationCsv(fields, locales), 'text/csv;charset=utf-8');
              setFeedback({ message: 'Le fichier traductions.csv est prêt à être téléchargé.' });
            }}>Exporter le CSV</button>
          </div>
          {feedback && (
            <p className="fq-survey-json-diagnostic" data-error={feedback.error} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>
          )}
        </div>
      </section>
      <section className="fq-editor-panel" aria-labelledby={`${heading}-texts`}>
        <h2 id={`${heading}-texts`}>Textes du formulaire</h2>
        <div className="fq-editor-fields">
          <div className="fq-editor-fields fq-translation-selectors">
            <label>
              {readOnly ? 'Langue à consulter' : 'Langue à modifier'}
              <select value={activeLocale} onChange={(event) => setLocale(event.currentTarget.value)}>
                <option value={fallbackLocale}>Texte par défaut</option>
                {locales.map((code) => <option key={code} value={code}>{localeLabel(code)}</option>)}
              </select>
            </label>
            <label>
              {readOnly ? 'Contenu à consulter' : 'Contenu à traduire'}
              <select value={activeGroup?.id ?? ''} disabled={!activeGroup} onChange={(event) => setGroupId(event.currentTarget.value)}>
                {groups.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
          </div>
          <p className="fq-editor-hint">Une traduction vide utilise le texte par défaut.</p>
          {activeGroup?.fields.map((field, index) => {
            const fallback = getTranslationText(field.value, fallbackLocale) || field.implicit;
            const editable = canTranslate(field, activeLocale);
            const text = getTranslationText(field.value, activeLocale);
            const id = `${heading}-text-${index}`;
            const description = activeLocale !== fallbackLocale && fallback;
            return (
              <div className="fq-translation-field" key={field.id}>
                <label htmlFor={id}>{field.label}</label>
                {description && <small className="fq-editor-hint" id={`${id}-fallback`}>Par défaut · {fallback}</small>}
                <textarea id={id} rows={2} dir="auto" value={text} readOnly={readOnly || !editable}
                  aria-describedby={description ? `${id}-fallback` : undefined}
                  placeholder={activeLocale === fallbackLocale ? field.implicit : undefined}
                  onChange={(event) => changeText(field, event.currentTarget.value)} />
                {!editable && <small className="fq-editor-hint">Format conservé dans le JSON.</small>}
              </div>
            );
          })}
          {activeLocale !== fallbackLocale && activeLocale !== opening && (
            <button type="button" className="fq-editor-button fq-editor-danger" disabled={readOnly} onClick={removeLocale}>Retirer cette langue</button>
          )}
        </div>
      </section>
    </div>
  );
}
