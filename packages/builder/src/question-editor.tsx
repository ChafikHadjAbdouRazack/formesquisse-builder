import { DndContext, PointerSensor, pointerWithin, useDroppable, useSensor } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, ReactNode, RefObject } from 'react';
import { ConditionSettings } from './condition-settings.js';
import type { ConditionSource } from './condition-settings.js';
import { createDraftHistory, recordDraftChange, restoreDraft } from './draft-history.js';
import type { EditorSelection, HistoryDirection } from './draft-history.js';
import { FormPreview } from './form-preview.js';
import {
  canReferenceName, createVisibilityExpression, getAffectedConditions, getConditionQuestions, inspectQuestionConditions,
} from './question-conditions.js';
import { PreservedProperties, QuestionProperties, QuestionRow } from './question-fields.js';
import {
  createChoice, createQuestion, getChoiceText, getChoiceValue, getQuestionTitle, getSurveyText, isChoiceQuestion,
  isEditableQuestion, isEditableText, questionTypes,
} from './question-types.js';
import type { Choice, Question, QuestionType, SurveyElement, SurveyObject } from './question-types.js';
import {
  SurveyImportError, createQuestionEntry, describeSurveyDocument, emptyDraft, getElementNames, getPageTitle,
  parseSurveyDocument, toSurveySchema,
} from './survey-document.js';
import type { Page, QuestionEntry, SurveyDraft } from './survey-document.js';
import { getAffectedPreservedExpressions, inspectPreservedExpressions } from './survey-expressions.js';
import { SurveyJsonEditor } from './survey-json-editor.js';

type AffectedConditions = ReturnType<typeof getAffectedConditions>;
type SidePanelName = 'palette' | 'properties';
const editorTabs = [
  { name: 'designer', label: 'Concepteur' },
  { name: 'json', label: 'JSON' },
] as const;
type EditorTab = (typeof editorTabs)[number]['name'];

export type FormesquisseSaveStatus =
  | { state: 'saving' | 'saved' }
  | { state: 'error'; message?: string; onRetry: () => void };

export interface QuestionEditorProps {
  document?: SurveyObject;
  onChange?: (document: SurveyObject) => void;
  saveStatus?: FormesquisseSaveStatus;
}

interface DraftChange {
  selection?: EditorSelection;
  fromInput?: boolean;
}

interface PendingChange {
  title: string;
  description?: string;
  affected: AffectedConditions;
  preserved?: string[];
  label: string;
  destructive?: boolean;
  confirm: () => void;
  cancel?: () => void;
}

function applyQuestionChanges(pages: Page[], changes: ReadonlyMap<SurveyElement, SurveyElement | undefined>) {
  if (!changes.size) return pages;

  return pages.map((page) => ({
    ...page,
    elements: page.elements.flatMap((entry) => {
      if (!changes.has(entry.definition)) return [entry];
      const definition = changes.get(entry.definition);
      return definition ? [{ ...entry, definition }] : [];
    }),
  }));
}

function clearAffectedConditions(affected: AffectedConditions) {
  return new Map<SurveyElement, SurveyElement | undefined>(
    affected.map(([question]) => [question, { ...question, visibleIf: undefined }]),
  );
}

function createEditorSource(document: SurveyObject | undefined, version = 0) {
  return {
    receivedDocument: document,
    currentDocument: document,
    initialDraft: document === undefined ? emptyDraft : parseSurveyDocument(JSON.stringify(document)),
    version,
  };
}

export function QuestionEditor({ document, onChange, saveStatus }: QuestionEditorProps) {
  const [source, setSource] = useState(() => createEditorSource(document));

  if (document !== source.receivedDocument) {
    const matchesDraft = document === source.currentDocument
      || JSON.stringify(document) === JSON.stringify(source.currentDocument);
    setSource(matchesDraft
      ? { ...source, receivedDocument: document }
      : createEditorSource(document, source.version + 1));
  }

  return (
    <DraftEditor
      key={source.version}
      initialDraft={source.initialDraft}
      saveStatus={saveStatus}
      onChange={(currentDocument) => {
        setSource((previous) => ({ ...previous, currentDocument }));
        onChange?.(currentDocument);
      }}
    />
  );
}

function DraftEditor({ initialDraft, onChange, saveStatus }: Omit<QuestionEditorProps, 'document'> & { initialDraft: SurveyDraft }) {
  const headingId = useId();
  const [history, setHistory] = useState(() => createDraftHistory(initialDraft));
  const { draft, document: currentDocument, selection } = history.current;
  const { pages } = draft;
  const inputGroup = useRef(0);
  const reportedDocument = useRef(currentDocument);
  const [fieldsVersion, setFieldsVersion] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [activeTab, setActiveTab] = useState<EditorTab>('designer');
  const [pendingChange, setPendingChange] = useState<PendingChange>();
  const [openPanel, setOpenPanel] = useState<SidePanelName>();
  const [previewSchema, setPreviewSchema] = useState<object>();
  const [jsonFeedback, setJsonFeedback] = useState<{ message: string; error?: boolean }>();
  const nextPageNumber = useRef(initialDraft.pages.length + 1);
  const nextQuestionNumber = useRef(initialDraft.pages.reduce((number, current) => number + current.elements.length, 1));
  const pageTitleInput = useRef<HTMLInputElement>(null);
  const selectedCard = useRef<HTMLButtonElement>(null);
  const changeDialog = useRef<HTMLDialogElement>(null);
  const paletteToggle = useRef<HTMLButtonElement>(null);
  const propertiesToggle = useRef<HTMLButtonElement>(null);
  const panelClose = useRef<HTMLButtonElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const importAttempt = useRef(0);
  const pendingFocus = useRef<'page' | 'question' | 'panel' | 'preview'>(null);
  const paletteId = `${headingId}-palette`;
  const propertiesId = `${headingId}-properties`;
  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 6 } });
  const page = pages.find(({ id }) => id === selection.pageId) ?? pages[0];
  const questions = page.elements;
  const selectedIndex = questions.findIndex(({ id }) => id === selection.questionId);
  const selectedQuestion = questions[selectedIndex];
  const selectedDefinition = selectedQuestion?.definition;
  const editableQuestion = selectedDefinition && isEditableQuestion(selectedDefinition) ? selectedDefinition : undefined;
  const conditions = useMemo(() => inspectQuestionConditions(
    pages.flatMap((current) => current.elements.map(({ definition }) => definition)),
  ), [pages]);
  const previewQuestions = useMemo(() => editableQuestion && getConditionQuestions(editableQuestion, conditions),
    [editableQuestion, conditions]);
  const preservedExpressions = useMemo(() => inspectPreservedExpressions(draft, conditions), [draft, conditions]);
  const selectedDependents = editableQuestion && getAffectedRules([editableQuestion]);
  const hasComplexConditions = Boolean(pendingChange?.preserved?.length);
  const formTitle = getSurveyText(draft.properties.title);
  const pageDescription = getSurveyText(page.properties.description);

  useEffect(() => {
    if (currentDocument === reportedDocument.current) return;
    reportedDocument.current = currentDocument;
    onChange?.(currentDocument);
  }, [currentDocument, onChange]);

  useLayoutEffect(() => {
    if (pendingFocus.current === 'page') pageTitleInput.current?.focus();
    if (pendingFocus.current === 'question') selectedCard.current?.focus();
    if (pendingFocus.current === 'panel') panelClose.current?.focus();
    if (pendingFocus.current === 'preview') previewButton.current?.focus();
    pendingFocus.current = null;
  });

  useLayoutEffect(() => {
    if (pendingChange && !changeDialog.current?.open) changeDialog.current?.showModal();
  }, [pendingChange]);

  function closePanel() {
    const toggle = openPanel === 'palette' ? paletteToggle : propertiesToggle;
    toggle.current?.focus();
    setOpenPanel(undefined);
  }

  function togglePanel(panel: SidePanelName) {
    if (openPanel === panel) {
      closePanel();
      return;
    }

    pendingFocus.current = 'panel';
    setOpenPanel(panel);
  }

  function focusPageTitle() {
    pendingFocus.current = 'page';
    if (propertiesToggle.current?.getClientRects().length) setOpenPanel('properties');
  }

  function openPreview() {
    const schema = structuredClone(toSurveySchema(draft));
    for (const key of ['cookieName', 'surveyId', 'surveyPostId', 'navigateToUrl', 'navigateToUrlOnCondition']) {
      delete schema[key];
    }
    setPreviewSchema(schema);
  }

  function closePreview() {
    pendingFocus.current = activeTab === 'designer' && selectedQuestion ? 'question' : 'preview';
    setPreviewSchema(undefined);
  }

  function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    let nextTab: EditorTab;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        nextTab = activeTab === 'designer' ? 'json' : 'designer';
        break;
      case 'Home':
        nextTab = 'designer';
        break;
      case 'End':
        nextTab = 'json';
        break;
      default:
        return;
    }
    event.preventDefault();
    setActiveTab(nextTab);
    event.currentTarget.querySelector<HTMLButtonElement>(`[aria-controls="${headingId}-${nextTab}"]`)?.focus();
  }

  function replaceDraft(next: SurveyDraft, nextSelection: EditorSelection) {
    const elementCount = next.pages.reduce((count, current) => count + current.elements.length, 0);
    nextPageNumber.current = Math.max(nextPageNumber.current, next.pages.length + 1);
    nextQuestionNumber.current = Math.max(nextQuestionNumber.current, elementCount + 1);
    setHistory((previous) => recordDraftChange(previous, next, nextSelection));
    setFieldsVersion((previous) => previous + 1);
  }

  function applyJson(next: SurveyDraft) {
    const selectedName = selectedDefinition?.name;
    const pageName = page.properties.name;
    const pageWithQuestion = selectedName && next.pages.find(({ elements }) => (
      elements.some(({ definition }) => definition.name === selectedName)
    ));
    const matchingPage = typeof pageName === 'string' && next.pages.find(({ properties }) => properties.name === pageName);
    const nextPage = pageWithQuestion || matchingPage || next.pages[pages.indexOf(page)] || next.pages[0];
    const questionId = selectedName ? nextPage.elements.find(({ definition }) => definition.name === selectedName)?.id : undefined;

    replaceDraft(next, { pageId: nextPage.id, questionId });
    setJsonFeedback({ message: 'JSON appliqué au brouillon.' });
  }

  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const attempt = ++importAttempt.current;
    setJsonFeedback(undefined);
    try {
      const text = await file.text();
      if (attempt !== importAttempt.current) return;

      const imported = parseSurveyDocument(text);
      const counts = describeSurveyDocument(imported);
      const pageCount = counts.pages === 1 ? '1 page' : `${counts.pages} pages`;
      const elementCount = counts.elements > 1 ? `${counts.elements} questions ou blocs` : `${counts.elements} question ou bloc`;
      setPendingChange({
        title: 'Remplacer le brouillon par ce formulaire ?',
        description: `Le fichier « ${file.name} » contient ${pageCount} et ${elementCount}, dont ${counts.readOnly} en lecture seule. En confirmant, vous remplacez le brouillon en cours.`,
        affected: [],
        label: 'Remplacer le brouillon',
        destructive: true,
        confirm: () => {
          replaceDraft(imported, { pageId: imported.pages[0].id });
          setOpenPanel(undefined);
          setJsonFeedback({ message: `Formulaire importé depuis « ${file.name} ».` });
        },
      });
    } catch (error) {
      if (attempt === importAttempt.current) {
        const reason = error instanceof SurveyImportError ? error.message : 'Le fichier n’a pas pu être lu.';
        setJsonFeedback({ error: true, message: `${reason} Le brouillon en cours est intact.` });
      }
    }
  }

  function exportJson() {
    const content = `${JSON.stringify(currentDocument, null, 2)}\n`;
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'formulaire.json';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setJsonFeedback({ message: 'Le fichier formulaire.json est prêt à être téléchargé.' });
  }

  function setPages(next: Page[], { selection, fromInput }: DraftChange = {}) {
    const group = fromInput ? inputGroup.current : undefined;
    setHistory((previous) => recordDraftChange(previous, { ...previous.current.draft, pages: next }, selection, group));
  }

  function select(selection: EditorSelection) {
    setHistory((previous) => ({ ...previous, current: { ...previous.current, selection } }));
  }

  function changeHistory(direction: HistoryDirection) {
    if (history[direction].length === 0) return;
    setHistory((previous) => restoreDraft(previous, direction));
    setFieldsVersion((previous) => previous + 1);
    setJsonFeedback(undefined);
    setAnnouncement(direction === 'undo' ? 'Modification annulée.' : 'Modification rétablie.');
  }

  function addPage() {
    let number = nextPageNumber.current;
    const names = new Set(pages.map(({ properties }) => typeof properties.name === 'string' && properties.name.trim().toLowerCase()));
    while (names.has(`page${number}`)) number += 1;
    nextPageNumber.current = number + 1;
    const next: Page = { id: number, properties: { name: `page${number}`, title: `Page ${number}` }, elements: [], elementsKey: 'elements' };
    focusPageTitle();
    setPages([...pages, next], { selection: { pageId: next.id } });
  }

  function updatePage(next: Page, options?: DraftChange) {
    setPages(pages.map((current) => current.id === next.id ? next : current), options);
  }

  function updateFormTitle(title: string) {
    if (title === formTitle) return;
    setHistory((previous) => {
      const { draft: current } = previous.current;
      const properties = { ...current.properties };
      if (title) properties.title = title;
      else delete properties.title;
      return recordDraftChange(previous, { ...current, properties });
    });
  }

  function getAffectedRules(sources: SurveyElement[], options?: {
    removingQuestions?: boolean;
    removedPage?: Page;
    choiceValue?: string;
  }) {
    return {
      affected: getAffectedConditions(conditions, sources, options).filter(([, condition]) => condition.editable),
      preserved: getAffectedPreservedExpressions(preservedExpressions, sources, options),
    };
  }

  function deletePage() {
    if (pages.length === 1) return;

    const remaining = pages.filter((current) => current !== page);
    const next = remaining[Math.min(pages.indexOf(page), remaining.length - 1)];
    const rules = getAffectedRules(questions.map(({ definition }) => definition), { removingQuestions: true, removedPage: page });
    const confirm = () => {
      focusPageTitle();
      setPages(applyQuestionChanges(remaining, clearAffectedConditions(rules.affected)), { selection: { pageId: next.id } });
    };

    if (!questions.length) {
      confirm();
      return;
    }

    const count = questions.length === 1 ? '1 question' : `${questions.length} questions`;
    setPendingChange({
      title: `Supprimer « ${getPageTitle(page)} » ?`,
      description: `La suppression de cette page supprimera aussi son contenu (${count}).`,
      ...rules,
      label: 'Supprimer la page',
      destructive: true,
      confirm,
    });
  }

  function isNameUsed(name: string, exceptId?: number) {
    const normalizedName = name.trim().toLowerCase();
    return pages.some((current) => current.elements.some(({ id, definition }) => (
      id !== exceptId && getElementNames(definition).some((used) => used.trim().toLowerCase() === normalizedName)
    )));
  }

  function nextQuestionIdentity() {
    let id = nextQuestionNumber.current;
    while (isNameUsed(`question_${id}`)) {
      id += 1;
    }

    nextQuestionNumber.current = id + 1;
    return { id, name: `question_${id}` };
  }

  function insertQuestion(question: QuestionEntry, index: number) {
    const elements = [...questions];
    elements.splice(index, 0, question);
    updatePage({ ...page, elements }, { selection: { pageId: page.id, questionId: question.id } });
  }

  function addQuestion(type: QuestionType) {
    const { id, name } = nextQuestionIdentity();
    insertQuestion(createQuestionEntry(id, createQuestion(type, name)), questions.length);
  }

  function updateQuestion(definition: Question, fromInput = false, nextChoiceNumber = selectedQuestion.nextChoiceNumber) {
    updatePage({
      ...page,
      elements: questions.map((question) => question === selectedQuestion
        ? { ...question, definition, nextChoiceNumber }
        : question),
    }, { fromInput });
  }

  function renameQuestion(name: string, onFinish: (confirmed: boolean) => void) {
    if (!editableQuestion || !selectedDependents) return;
    const definition = editableQuestion;
    const renamed = { ...definition, name };
    setPendingChange({
      title: `Renommer « ${getQuestionTitle(definition)} » ?`,
      description: `Le nom technique deviendra « ${name} ».`,
      ...selectedDependents,
      label: 'Renommer la question',
      cancel: () => onFinish(false),
      confirm: () => {
        const changes = new Map<SurveyElement, SurveyElement>([[definition, renamed]]);
        for (const [target, { editable }] of selectedDependents.affected) {
          const visibleIf = editable && createVisibilityExpression({ ...editable, source: renamed });
          if (!visibleIf) return;
          changes.set(target, { ...(changes.get(target) ?? target), visibleIf });
        }
        setPages(applyQuestionChanges(pages, changes));
        onFinish(true);
      },
    });
  }

  function addChoice() {
    if (!editableQuestion || !isChoiceQuestion(editableQuestion)) return;
    const { nextChoiceNumber } = selectedQuestion;
    const choices = [...(editableQuestion.choices ?? []), createChoice(nextChoiceNumber)];
    updateQuestion({ ...editableQuestion, choices }, false, nextChoiceNumber + 1);
  }

  function removeChoice(choice: Choice, restoreFocus: () => void) {
    if (!editableQuestion || !isChoiceQuestion(editableQuestion)) return;
    const definition = editableQuestion;

    const rules = getAffectedRules([definition], { choiceValue: String(getChoiceValue(choice)) });
    const confirm = () => {
      const changes = clearAffectedConditions(rules.affected);
      changes.set(definition, {
        ...definition,
        visibleIf: changes.has(definition) ? undefined : definition.visibleIf,
        choices: definition.choices?.filter((current) => current !== choice),
      });
      setPages(applyQuestionChanges(pages, changes));
      restoreFocus();
    };

    if (!rules.affected.length && !rules.preserved.length) {
      confirm();
      return;
    }

    setPendingChange({
      title: `Supprimer l’option « ${getChoiceText(choice)} » ?`,
      ...rules,
      label: 'Supprimer l’option',
      destructive: true,
      confirm,
    });
  }

  function duplicateQuestion() {
    if (!editableQuestion) return;
    const { id, name } = nextQuestionIdentity();
    const definition = structuredClone(editableQuestion);
    definition.name = name;
    definition.title = `${getQuestionTitle(selectedQuestion.definition)} (copie)`;
    pendingFocus.current = 'question';
    insertQuestion({ ...selectedQuestion, id, definition }, selectedIndex + 1);
  }

  function deleteQuestion() {
    const { definition } = selectedQuestion;
    const rules = getAffectedRules([definition], { removingQuestions: true });
    const confirm = () => {
      const next = questions[selectedIndex + 1] ?? questions[selectedIndex - 1];
      const changes = clearAffectedConditions(rules.affected);
      changes.set(definition, undefined);
      if (next) pendingFocus.current = 'question';
      else focusPageTitle();
      setPages(applyQuestionChanges(pages, changes), { selection: { pageId: page.id, questionId: next?.id } });
    };

    if (!rules.affected.length && !rules.preserved.length) {
      confirm();
      return;
    }

    setPendingChange({
      title: `Supprimer « ${getQuestionTitle(definition)} » ?`,
      ...rules,
      label: 'Supprimer la question',
      destructive: true,
      confirm,
    });
  }

  function finishChange(confirmed: boolean) {
    changeDialog.current?.close();
    setPendingChange(undefined);
    if (confirmed) pendingChange?.confirm();
    else pendingChange?.cancel?.();
  }

  function moveQuestion(question: QuestionEntry, destination: Page, position: number) {
    const sourceIndex = questions.indexOf(question);
    const samePage = page === destination;
    const lastPosition = samePage ? questions.length - 1 : destination.elements.length;
    if (sourceIndex < 0 || position < 0 || position > lastPosition || (samePage && position === sourceIndex)) return;

    const sourceElements = questions.filter((current) => current !== question);
    const destinationElements = samePage ? sourceElements : [...destination.elements];
    destinationElements.splice(position, 0, question);

    if (!samePage) pendingFocus.current = 'question';
    setPages(pages.map((current) => {
      if (current === destination) return { ...current, elements: destinationElements };
      if (current === page) return { ...current, elements: sourceElements };
      return current;
    }), { selection: { pageId: destination.id, questionId: question.id } });
    setAnnouncement(
      `Question « ${getQuestionTitle(question.definition)} » déplacée sur « ${getPageTitle(destination)} », `
      + `position ${position + 1} sur ${destinationElements.length}.`,
    );
  }

  function finishDrag({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;

    const question = questions.find(({ id }) => id === active.id);
    if (!question) return;

    if (typeof over.id === 'number') {
      moveQuestion(question, page, questions.findIndex(({ id }) => id === over.id));
      return;
    }

    const destination = pages.find(({ id }) => String(id) === over.id);
    if (destination) moveQuestion(question, destination, destination.elements.length);
  }

  function getConditionSources(target: Question): ConditionSource[] {
    return pages.flatMap((current) => current.elements.map(({ definition }) => definition)
      .filter(isEditableQuestion)
      .filter((definition) => definition !== target)
      .map((definition) => {
        let unavailable: string | undefined;
        if (getConditionQuestions(definition, conditions).includes(target)) {
          unavailable = 'créerait un cycle';
        } else if (!canReferenceName(definition.name)) {
          unavailable = 'nom technique incompatible';
        } else if (definition.valueName && definition.valueName !== definition.name) {
          unavailable = 'nom de réponse distinct';
        } else if (isChoiceQuestion(definition) && !definition.choices?.length) {
          unavailable = 'aucune option';
        }
        return { question: definition, pageTitle: getPageTitle(current), unavailable };
      }));
  }

  return (
    <section className="fq-editor" aria-labelledby={headingId} onFocusCapture={() => { inputGroup.current += 1; }}>
      <header className="fq-editor-header">
        <div className="fq-editor-heading">
          <h1 id={headingId}>{formTitle.trim() || 'Éditeur de formulaires'}</h1>
          {saveStatus && <SaveStatus status={saveStatus} />}
        </div>
        <div className="fq-editor-actions">
          {activeTab === 'designer' && (
            <>
              {isEditableText(draft.properties.title) && (
                <FormTitleEditor title={formTitle} onSave={updateFormTitle} />
              )}
              <button
                className="fq-editor-button fq-panel-toggle"
                type="button"
                ref={paletteToggle}
                aria-controls={paletteId}
                aria-expanded={openPanel === 'palette'}
                onClick={() => togglePanel('palette')}
              >
                Palette
              </button>
              <button
                className="fq-editor-button fq-panel-toggle"
                type="button"
                ref={propertiesToggle}
                aria-controls={propertiesId}
                aria-expanded={openPanel === 'properties'}
                onClick={() => togglePanel('properties')}
              >
                Propriétés
              </button>
            </>
          )}
          <div className="fq-editor-actions" role="group" aria-label="Historique">
            <button className="fq-editor-button" type="button" aria-disabled={!history.undo.length} onClick={() => changeHistory('undo')}>
              Annuler
            </button>
            <button className="fq-editor-button" type="button" aria-disabled={!history.redo.length} onClick={() => changeHistory('redo')}>
              Rétablir
            </button>
          </div>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={importJson} />
          <button className="fq-editor-button" type="button" onClick={() => fileInput.current?.click()}>
            Importer le JSON
          </button>
          <button className="fq-editor-button" type="button" onClick={exportJson}>Exporter le JSON</button>
          <button
            className="fq-editor-button fq-editor-primary"
            type="button"
            ref={previewButton}
            aria-haspopup="dialog"
            onClick={openPreview}
          >
            Aperçu
          </button>
        </div>
      </header>
      {jsonFeedback && (
        <p className="fq-json-feedback" data-error={jsonFeedback.error || undefined} role={jsonFeedback.error ? 'alert' : 'status'}>
          {jsonFeedback.message}
        </p>
      )}
      <div className="fq-editor-tabs" role="tablist" aria-label="Vues de l’éditeur" onKeyDown={navigateTabs}>
        {editorTabs.map(({ name, label }) => (
          <button
            className="fq-editor-tab"
            key={name}
            id={`${headingId}-${name}-tab`}
            type="button"
            role="tab"
            aria-selected={activeTab === name}
            aria-controls={`${headingId}-${name}`}
            tabIndex={activeTab === name ? 0 : -1}
            onClick={() => setActiveTab(name)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="fq-editor-layout"
        id={`${headingId}-designer`}
        role="tabpanel"
        aria-labelledby={`${headingId}-designer-tab`}
        tabIndex={0}
        hidden={activeTab !== 'designer'}
      >
        <SidePanel
          id={paletteId}
          title="Types de questions"
          closeLabel="Fermer la palette"
          expanded={openPanel === 'palette'}
          closeRef={panelClose}
          onClose={closePanel}
        >
          <div className="fq-editor-palette">
            {(Object.keys(questionTypes) as QuestionType[]).map((type) => (
              <button className="fq-palette-button" key={type} type="button" onClick={() => addQuestion(type)}>
                <span className="fq-type-icon" aria-hidden="true">{questionTypes[type].icon}</span>
                <span>
                  <strong>{questionTypes[type].label}</strong>
                  <small>{questionTypes[type].description}</small>
                </span>
                <span className="fq-palette-add" aria-hidden="true">+</span>
              </button>
            ))}
          </div>
        </SidePanel>

        <DndContext
          sensors={[pointerSensor]}
          collisionDetection={pointerWithin}
          onDragEnd={finishDrag}
          accessibility={{
            announcements: {
              onDragStart: () => 'Déplacement de la question en cours.',
              onDragOver: () => undefined,
              onDragEnd: ({ active, over }) => !over || active.id === over.id ? 'Déplacement annulé.' : '',
              onDragCancel: () => 'Déplacement annulé.',
            },
          }}
        >
          <section className="fq-editor-panel fq-editor-page" aria-labelledby={`${headingId}-page`}>
            <nav className="fq-page-navigation" aria-label="Pages du formulaire">
              {pages.map((current) => (
                <PageButton
                  key={current.id}
                  page={current}
                  active={current === page}
                  onSelect={() => select({ pageId: current.id })}
                />
              ))}
              <button className="fq-editor-button" type="button" onClick={addPage}>
                <span aria-hidden="true">+ </span>Ajouter une page
              </button>
            </nav>

            <div className="fq-page-heading">
              <h2 id={`${headingId}-page`}>{getPageTitle(page)}</h2>
              {selectedQuestion && (
                <button className="fq-editor-button" type="button" onClick={() => {
                  focusPageTitle();
                  select({ pageId: page.id });
                }}>
                  Modifier la page
                </button>
              )}
            </div>
            {pageDescription && <p className="fq-page-description">{pageDescription}</p>}
            {questions.length === 0 ? (
              <p className="fq-editor-empty-page">Ajoutez une question depuis la palette pour commencer.</p>
            ) : (
              <ul className="fq-question-list">
                {questions.map(({ id, definition }, index) => (
                  <QuestionRow
                    key={id}
                    id={id}
                    index={index}
                    question={definition}
                    selected={id === selection.questionId}
                    previewQuestions={id === selection.questionId ? previewQuestions : undefined}
                    buttonRef={id === selection.questionId ? selectedCard : undefined}
                    onSelect={() => select({ pageId: page.id, questionId: id })}
                  />
                ))}
              </ul>
            )}
          </section>
        </DndContext>

        <SidePanel
          id={propertiesId}
          title="Propriétés"
          closeLabel="Fermer les propriétés"
          expanded={openPanel === 'properties'}
          closeRef={panelClose}
          onClose={closePanel}
        >
          {selectedQuestion ? (
            <>
              {editableQuestion && selectedDependents ? (
                <>
                  <QuestionProperties
                    key={`${selectedQuestion.id}-${fieldsVersion}`}
                    question={editableQuestion}
                    isNameUsed={(name) => isNameUsed(name, selectedQuestion.id)}
                    requiresRenameConfirmation={Boolean(selectedDependents.affected.length || selectedDependents.preserved.length)}
                    onChange={updateQuestion}
                    onRename={renameQuestion}
                    onAddChoice={addChoice}
                    onRemoveChoice={removeChoice}
                  />
                  <ConditionSettings
                    key={`condition-${selectedQuestion.id}-${fieldsVersion}`}
                    question={editableQuestion}
                    condition={conditions.get(editableQuestion)?.editable}
                    sources={getConditionSources(editableQuestion)}
                    onChange={(visibleIf) => updateQuestion({ ...editableQuestion, visibleIf })}
                  />
                </>
              ) : (
                <p className="fq-editor-hint">Cet élément est en lecture seule. Sa configuration est conservée à l’export.</p>
              )}
              <QuestionActions
                key={`${page.id}-${selectedQuestion.id}`}
                index={selectedIndex}
                count={questions.length}
                destinations={pages.filter((current) => current !== page)}
                onReorder={(position) => moveQuestion(selectedQuestion, page, position)}
                onMove={(destination) => moveQuestion(selectedQuestion, destination, destination.elements.length)}
                onDuplicate={editableQuestion ? duplicateQuestion : undefined}
                onDelete={deleteQuestion}
              />
            </>
          ) : (
            <div className="fq-editor-fields">
              <label>
                Titre de la page
                <input
                  ref={pageTitleInput}
                  value={getSurveyText(page.properties.title)}
                  readOnly={!isEditableText(page.properties.title)}
                  onChange={(event) => updatePage(
                    { ...page, properties: { ...page.properties, title: event.target.value } },
                    { fromInput: true },
                  )}
                />
              </label>
              <label>
                Description de la page
                <textarea
                  rows={2}
                  value={pageDescription}
                  readOnly={!isEditableText(page.properties.description)}
                  onChange={(event) => updatePage(
                    { ...page, properties: { ...page.properties, description: event.target.value } },
                    { fromInput: true },
                  )}
                />
              </label>
              <PreservedProperties names={Object.keys(page.properties).filter((key) => key !== 'name'
                && (!(key === 'title' || key === 'description') || !isEditableText(page.properties[key])))} />
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                disabled={pages.length === 1}
                onClick={deletePage}
              >
                Supprimer la page
              </button>
            </div>
          )}
        </SidePanel>
      </div>
      <div id={`${headingId}-json`} role="tabpanel" aria-labelledby={`${headingId}-json-tab`} tabIndex={0} hidden={activeTab !== 'json'}>
        <SurveyJsonEditor document={currentDocument} onApply={applyJson} />
      </div>

      <p className="fq-editor-status" role="status">{announcement}</p>
      <dialog
        className="fq-delete-dialog"
        ref={changeDialog}
        aria-labelledby={`${headingId}-change-title`}
        aria-describedby={`${headingId}-change-description`}
        onCancel={(event) => {
          event.preventDefault();
          finishChange(false);
        }}
      >
        {pendingChange && (
          <>
            <h2 id={`${headingId}-change-title`}>{pendingChange.title}</h2>
            <div id={`${headingId}-change-description`}>
              {pendingChange.description && <p>{pendingChange.description}</p>}
              {(pendingChange.affected.length > 0 || hasComplexConditions) && (
                <>
                  <p>{hasComplexConditions
                    ? 'Les expressions en lecture seule signalées ci-dessous empêchent cette modification.'
                    : pendingChange.destructive
                      ? 'Les conditions d’affichage des questions suivantes seront retirées.'
                      : 'Le nouveau nom technique sera reporté dans les conditions des questions suivantes.'}
                  </p>
                  <ul>
                    {pendingChange.affected.map(([target]) => (
                      <li key={target.name}>
                        {getQuestionTitle(target)}
                      </li>
                    ))}
                    {pendingChange.preserved?.map((label, index) => (
                      <li key={`${label}-${index}`}>{label} · lecture seule</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div className="fq-editor-actions">
              <button className="fq-editor-button" type="button" onClick={() => finishChange(false)}>
                {hasComplexConditions ? 'Fermer' : 'Annuler'}
              </button>
              {!hasComplexConditions && (
                <button
                  className={`fq-editor-button${pendingChange.destructive ? ' fq-editor-danger' : ''}`}
                  type="button"
                  onClick={() => finishChange(true)}
                >
                  {pendingChange.label}
                </button>
              )}
            </div>
          </>
        )}
      </dialog>
      {previewSchema && <FormPreview schema={previewSchema} onClose={closePreview} />}
    </section>
  );
}

function FormTitleEditor({ title, onSave }: { title: string; onSave: (title: string) => void }) {
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);

  function open() {
    if (!dialog.current || !input.current) return;
    input.current.value = title;
    dialog.current.showModal();
    input.current.select();
  }

  function save() {
    if (!input.current) return;
    onSave(input.current.value.trim());
    dialog.current?.close();
  }

  return (
    <>
      <button className="fq-editor-button" type="button" aria-haspopup="dialog" onClick={open}>Modifier le titre</button>
      <dialog className="fq-delete-dialog" ref={dialog} aria-labelledby={headingId}>
        <div className="fq-editor-fields">
          <h2 id={headingId}>Modifier le titre</h2>
          <label>
            Titre du formulaire
            <input ref={input} onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              save();
            }} />
          </label>
          <div className="fq-editor-actions">
            <button className="fq-editor-button" type="button" onClick={() => dialog.current?.close()}>Annuler</button>
            <button className="fq-editor-button fq-editor-primary" type="button" onClick={save}>Appliquer</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

function SaveStatus({ status }: { status: FormesquisseSaveStatus }) {
  const messages = {
    saving: 'Enregistrement en cours…',
    saved: 'Brouillon enregistré',
    error: 'Échec de l’enregistrement du brouillon.',
  };

  return (
    <div className="fq-save-status" data-state={status.state}>
      <span role="status">{status.state === 'error' ? status.message ?? messages.error : messages[status.state]}</span>
      {status.state === 'error' && (
        <button className="fq-editor-button" type="button" onClick={status.onRetry}>Réessayer</button>
      )}
    </div>
  );
}

function SidePanel({ id, title, closeLabel, expanded, closeRef, onClose, children }: {
  id: string;
  title: string;
  closeLabel: string;
  expanded: boolean;
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <aside
      id={id}
      className="fq-editor-panel fq-editor-side-panel"
      aria-labelledby={`${id}-title`}
      data-expanded={expanded || undefined}
      onKeyDown={(event) => {
        if (expanded && event.key === 'Escape' && !event.defaultPrevented && closeRef.current?.getClientRects().length) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="fq-side-panel-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        <button
          className="fq-editor-button fq-panel-close"
          type="button"
          ref={expanded ? closeRef : undefined}
          aria-label={closeLabel}
          onClick={onClose}
        >
          Fermer
        </button>
      </div>
      {children}
    </aside>
  );
}

function PageButton({ page, active, onSelect }: { page: Page; active: boolean; onSelect: () => void }) {
  const { isOver, setNodeRef } = useDroppable({ id: String(page.id), disabled: active });

  return (
    <button
      className="fq-editor-button fq-page-button"
      type="button"
      aria-current={active ? 'page' : undefined}
      data-drop-target={isOver || undefined}
      ref={setNodeRef}
      onClick={onSelect}
    >
      {getPageTitle(page)}
    </button>
  );
}

function QuestionActions({ index, count, destinations, onReorder, onMove, onDuplicate, onDelete }: {
  index: number;
  count: number;
  destinations: Page[];
  onReorder: (position: number) => void;
  onMove: (page: Page) => void;
  onDuplicate?: () => void;
  onDelete: () => void;
}) {
  const [destinationId, setDestinationId] = useState('');
  const destination = destinations.find(({ id }) => String(id) === destinationId);

  return (
    <fieldset className="fq-question-actions fq-editor-fields">
      <legend>Actions de la question</legend>
      <div className="fq-editor-actions">
        <button
          className="fq-editor-button"
          type="button"
          aria-disabled={index === 0}
          onClick={() => onReorder(index - 1)}
        >
          Monter
        </button>
        <button
          className="fq-editor-button"
          type="button"
          aria-disabled={index === count - 1}
          onClick={() => onReorder(index + 1)}
        >
          Descendre
        </button>
      </div>
      {destinations.length > 0 && (
        <div className="fq-editor-fields">
          <label>
            Page de destination
            <select value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>
              <option value="" disabled>Choisir une page</option>
              {destinations.map((current) => (
                <option key={current.id} value={current.id}>{getPageTitle(current)}</option>
              ))}
            </select>
          </label>
          <button
            className="fq-editor-button"
            type="button"
            disabled={!destination}
            onClick={() => destination && onMove(destination)}
          >
            Déplacer
          </button>
        </div>
      )}
      <div className="fq-editor-actions">
        {onDuplicate && <button className="fq-editor-button" type="button" onClick={onDuplicate}>Dupliquer</button>}
        <button className="fq-editor-button fq-editor-danger" type="button" onClick={onDelete}>
          Supprimer la question
        </button>
      </div>
    </fieldset>
  );
}
