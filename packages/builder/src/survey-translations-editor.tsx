import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { surveyLocalization } from 'survey-core';
import { downloadText } from './json-download.js';
import { getPageTitle } from './survey-document.js';
import type { SurveyDraft } from './survey-document.js';
import { exportTranslationCsv, importTranslationCsv, TranslationCsvError } from './survey-translations-csv.js';
import {
  canTranslate, configureSurveyLocales, fallbackLocale, getOpeningLocale, getSurveyLocales, getTranslationText,
  hasTranslationSource, isSurveyLocale, localeLabel, updateSurveyTranslations,
} from './survey-translations.js';
import type { TranslationField, TranslationGroup } from './survey-translations.js';

type TranslationFilter = 'all' | 'missing' | 'translated';
type CsvAction = 'check' | 'import';

function isMissing(field: TranslationField, locale: string) {
  return canTranslate(field, locale) && getTranslationText(field.value, locale) === '' && hasTranslationSource(field)
    && (locale !== fallbackLocale || !field.implicit);
}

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
  const csvAction = useRef<CsvAction>('import');
  const [locale, setLocale] = useState(fallbackLocale);
  const [candidate, setCandidate] = useState('');
  const [groupId, setGroupId] = useState('');
  const [pageId, setPageId] = useState('');
  const [filter, setFilter] = useState<TranslationFilter>('all');
  const [focusedField, setFocusedField] = useState<string>();
  const [feedback, setFeedback] = useState<{ message: string; error?: true }>();
  const fields = useMemo(() => groups.flatMap((group) => group.fields), [groups]);
  const locales = getSurveyLocales(draft, fields);
  const opening = getOpeningLocale(draft.properties);
  const activeLocale = locales.includes(locale) ? locale : fallbackLocale;
  const activePageId = pageId === 'form' || draft.pages.some(({ id }) => String(id) === pageId) ? pageId : '';
  const pageGroups = groups.filter((group) => (
    !activePageId || (activePageId === 'form' ? group.pageId === undefined : String(group.pageId) === activePageId)
  ));
  const missingCount = pageGroups.reduce((count, group) =>
    count + group.fields.filter((field) => isMissing(field, activeLocale)).length, 0);
  const missingLabel = activeLocale === fallbackLocale
    ? (missingCount === 1 ? 'texte par défaut manquant' : 'textes par défaut manquants')
    : (missingCount === 1 ? 'traduction manquante' : 'traductions manquantes');
  const visibleGroups = pageGroups.map((group) => ({
    ...group,
    fields: group.fields.filter((field) => (
      filter === 'all' || field.id === focusedField || (filter === 'missing'
        ? isMissing(field, activeLocale) : getTranslationText(field.value, activeLocale) !== '')
    )),
  })).filter((group) => group.fields.length > 0);
  const activeGroup = visibleGroups.find(({ id }) => id === groupId) ?? visibleGroups[0];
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

  function chooseCsv(action: CsvAction) {
    csvAction.current = action;
    fileInput.current?.click();
  }

  async function readCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || readOnly) return;

    const attempt = ++importAttempt.current;
    const action = csvAction.current;
    setFeedback(undefined);
    try {
      const text = await file.text();
      if (attempt !== importAttempt.current) return;
      if (latestDraft.current !== draft) throw new TranslationCsvError('Le brouillon a changé pendant la lecture du CSV. Sélectionnez à nouveau le fichier.');
      const next = importTranslationCsv(draft, fields, text);
      if (action === 'import') {
        onChange(next);
        setFeedback({ message: next === draft ? 'Le CSV correspond aux traductions du brouillon.' : `Traductions importées depuis « ${file.name} ».` });
      } else {
        setFeedback({ message: next === draft
          ? 'CSV valide. Les traductions correspondent au brouillon.'
          : 'CSV valide. Cliquez sur « Importer le CSV » pour appliquer ses traductions.' });
      }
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
          <input ref={fileInput} type="file" accept=".csv,text/csv" hidden disabled={readOnly} onChange={readCsv} />
          <div className="fq-editor-actions fq-translation-csv" role="group" aria-label="Échange CSV">
            <button type="button" className="fq-editor-button" disabled={readOnly} onClick={() => chooseCsv('import')}>Importer le CSV</button>
            <button type="button" className="fq-editor-button" disabled={readOnly} onClick={() => chooseCsv('check')}>Vérifier le CSV</button>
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
            {!draft.singlePage && (
              <label>
                Page
                <select value={activePageId} onChange={(event) => setPageId(event.currentTarget.value)}>
                  <option value="">Toutes les pages et le formulaire</option>
                  <option value="form">Formulaire</option>
                  {draft.pages.map((page, index) => (
                    <option key={page.id} value={page.id}>Page {index + 1} · {getPageTitle(page)}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              État de traduction
              <select value={filter} onChange={(event) => setFilter(event.currentTarget.value as TranslationFilter)}>
                <option value="all">Tous les états</option>
                <option value="missing">{activeLocale === fallbackLocale ? 'Textes par défaut manquants' : 'Traductions manquantes'}</option>
                <option value="translated">{activeLocale === fallbackLocale ? 'Textes par défaut renseignés' : 'Traductions renseignées'}</option>
              </select>
            </label>
            <label className="fq-translation-content">
              {readOnly ? 'Contenu à consulter' : 'Contenu à traduire'}
              <select value={activeGroup?.id ?? ''} disabled={!activeGroup} onChange={(event) => setGroupId(event.currentTarget.value)}>
                {visibleGroups.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
          </div>
          <p className="fq-editor-hint">
            {missingCount} {missingLabel}
          </p>
          {!activeGroup && <p className="fq-editor-hint">Aucun texte ne correspond aux filtres.</p>}
          {activeGroup?.fields.map((field) => {
            const dialect = activeLocale.split('-')[0];
            const regionalFallback = dialect !== activeLocale && getTranslationText(field.value, dialect);
            const fallback = regionalFallback || getTranslationText(field.value, fallbackLocale) || field.implicit;
            const editable = canTranslate(field, activeLocale);
            const text = getTranslationText(field.value, activeLocale);
            const id = `${heading}-text-${encodeURIComponent(field.id)}`;
            const description = activeLocale !== fallbackLocale && fallback;
            const missing = isMissing(field, activeLocale);
            const describedBy = [description && `${id}-fallback`, missing && `${id}-missing`].filter(Boolean).join(' ');
            return (
              <div className="fq-translation-field" key={field.id}>
                <label htmlFor={id}>{field.label}</label>
                {missing && (
                  <small className="fq-translation-missing" id={`${id}-missing`}>
                    {activeLocale === fallbackLocale ? 'Texte par défaut manquant' : 'Traduction manquante'}
                  </small>
                )}
                {description && (
                  <small className="fq-editor-hint" id={`${id}-fallback`}>
                    {regionalFallback ? localeLabel(dialect) : 'Par défaut'} · {fallback}
                  </small>
                )}
                <textarea id={id} rows={2} dir="auto" value={text} readOnly={readOnly || !editable}
                  aria-describedby={describedBy || undefined}
                  onFocus={() => setFocusedField(field.id)} onBlur={() => setFocusedField(undefined)}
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
