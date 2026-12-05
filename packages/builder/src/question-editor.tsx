import { DndContext, PointerSensor, pointerWithin, useDroppable, useSensor } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { ConditionSettings } from './condition-settings.js';
import type { ConditionSource } from './condition-settings.js';
import { FormPreview } from './form-preview.js';
import {
  canReferenceName, createVisibilityExpression, getAffectedConditions, getConditionQuestions, inspectQuestionConditions,
} from './question-conditions.js';
import { QuestionProperties, QuestionRow } from './question-fields.js';
import { createChoice, createQuestion, getQuestionTitle, questionTypes } from './question-types.js';
import type { Choice, Question, QuestionType } from './question-types.js';

interface QuestionEntry {
  id: number;
  definition: Question;
  nextChoiceNumber: number;
}

interface Page {
  name: string;
  title: string;
  description?: string;
  elements: QuestionEntry[];
}

type AffectedConditions = ReturnType<typeof getAffectedConditions>;
type SidePanelName = 'palette' | 'properties';

interface PendingChange {
  title: string;
  description?: string;
  affected: AffectedConditions;
  label: string;
  destructive?: boolean;
  confirm: () => void;
  cancel?: () => void;
}

const firstPage: Page = { name: 'page1', title: 'Page 1', elements: [] };

function getPageTitle(page: Page) {
  return page.title.trim() || page.name;
}

function applyQuestionChanges(pages: Page[], changes: ReadonlyMap<Question, Question | undefined>) {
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
  return new Map<Question, Question | undefined>(
    affected.map(([question]) => [question, { ...question, visibleIf: undefined }]),
  );
}

export function QuestionEditor() {
  const headingId = useId();
  const [pages, setPages] = useState([firstPage]);
  const [activePageName, setActivePageName] = useState(firstPage.name);
  const [selectedQuestionId, setSelectedQuestionId] = useState<number>();
  const [announcement, setAnnouncement] = useState('');
  const [pendingChange, setPendingChange] = useState<PendingChange>();
  const [openPanel, setOpenPanel] = useState<SidePanelName>();
  const [previewSchema, setPreviewSchema] = useState<object>();
  const nextPageNumber = useRef(2);
  const nextQuestionNumber = useRef(1);
  const pageTitleInput = useRef<HTMLInputElement>(null);
  const selectedCard = useRef<HTMLButtonElement>(null);
  const changeDialog = useRef<HTMLDialogElement>(null);
  const paletteToggle = useRef<HTMLButtonElement>(null);
  const propertiesToggle = useRef<HTMLButtonElement>(null);
  const panelClose = useRef<HTMLButtonElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<'page' | 'question' | 'panel' | 'preview'>(null);
  const paletteId = `${headingId}-palette`;
  const propertiesId = `${headingId}-properties`;
  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 6 } });
  const page = pages.find(({ name }) => name === activePageName) ?? pages[0];
  const questions = page.elements;
  const selectedIndex = questions.findIndex(({ id }) => id === selectedQuestionId);
  const selectedQuestion = questions[selectedIndex];
  const conditions = useMemo(() => inspectQuestionConditions(
    pages.flatMap((current) => current.elements.map(({ definition }) => definition)),
  ), [pages]);
  const previewQuestions = useMemo(() => selectedQuestion && getConditionQuestions(selectedQuestion.definition, conditions),
    [selectedQuestion, conditions]);
  const selectedDependents = selectedQuestion ? getAffectedConditions(conditions, [selectedQuestion.definition]) : [];
  const hasComplexConditions = pendingChange?.affected.some(([, condition]) => !condition.editable);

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
    setPreviewSchema(structuredClone({
      locale: 'fr',
      showQuestionNumbers: 'off',
      pages: pages.map(({ elements, ...pageProperties }) => ({
        ...pageProperties,
        elements: elements.map(({ definition }) => definition),
      })),
    }));
  }

  function closePreview() {
    pendingFocus.current = selectedQuestion ? 'question' : 'preview';
    setPreviewSchema(undefined);
  }

  function selectPage(name: string) {
    setActivePageName(name);
    setSelectedQuestionId(undefined);
  }

  function addPage() {
    const number = nextPageNumber.current++;
    const next = { name: `page${number}`, title: `Page ${number}`, elements: [] };
    focusPageTitle();
    setPages([...pages, next]);
    selectPage(next.name);
  }

  function updatePage(next: Page) {
    setPages(pages.map((current) => current.name === next.name ? next : current));
  }

  function deletePage() {
    if (pages.length === 1) return;

    const remaining = pages.filter((current) => current !== page);
    const next = remaining[Math.min(pages.indexOf(page), remaining.length - 1)];
    const affected = getAffectedConditions(conditions, questions.map(({ definition }) => definition), { removingQuestions: true });
    const confirm = () => {
      focusPageTitle();
      setPages(applyQuestionChanges(remaining, clearAffectedConditions(affected)));
      selectPage(next.name);
    };

    if (!questions.length) {
      confirm();
      return;
    }

    const count = questions.length === 1 ? '1 question' : `${questions.length} questions`;
    setPendingChange({
      title: `Supprimer « ${getPageTitle(page)} » ?`,
      description: `La suppression de cette page supprimera aussi son contenu (${count}).`,
      affected,
      label: 'Supprimer la page',
      destructive: true,
      confirm,
    });
  }

  function isNameUsed(name: string, exceptId?: number) {
    const normalizedName = name.toLowerCase();
    return pages.some((current) => current.elements.some(({ id, definition }) => (
      id !== exceptId && definition.name.toLowerCase() === normalizedName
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
    updatePage({ ...page, elements });
    setSelectedQuestionId(question.id);
  }

  function addQuestion(type: QuestionType) {
    const { id, name } = nextQuestionIdentity();
    const definition = createQuestion(type, name);
    const nextChoiceNumber = 'choices' in definition ? definition.choices.length + 1 : 1;

    insertQuestion({ id, definition, nextChoiceNumber }, questions.length);
  }

  function updateQuestion(definition: Question, nextChoiceNumber = selectedQuestion.nextChoiceNumber) {
    updatePage({
      ...page,
      elements: questions.map((question) => question === selectedQuestion
        ? { ...question, definition, nextChoiceNumber }
        : question),
    });
  }

  function renameQuestion(name: string, onFinish: (confirmed: boolean) => void) {
    const definition = selectedQuestion.definition;
    const renamed = { ...definition, name };
    setPendingChange({
      title: `Renommer « ${getQuestionTitle(definition)} » ?`,
      description: `Le nom technique deviendra « ${name} ».`,
      affected: selectedDependents,
      label: 'Renommer la question',
      cancel: () => onFinish(false),
      confirm: () => {
        const changes = new Map<Question, Question>([[definition, renamed]]);
        for (const [target, { editable }] of selectedDependents) {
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
    const { definition, nextChoiceNumber } = selectedQuestion;
    if (!('choices' in definition)) return;

    updateQuestion({ ...definition, choices: [...definition.choices, createChoice(nextChoiceNumber)] }, nextChoiceNumber + 1);
  }

  function removeChoice(choice: Choice, restoreFocus: () => void) {
    const { definition } = selectedQuestion;
    if (!('choices' in definition)) return;

    const affected = getAffectedConditions(conditions, [definition], { choiceValue: choice.value });
    const confirm = () => {
      const changes = clearAffectedConditions(affected);
      changes.set(definition, {
        ...definition,
        visibleIf: changes.has(definition) ? undefined : definition.visibleIf,
        choices: definition.choices.filter((current) => current !== choice),
      });
      setPages(applyQuestionChanges(pages, changes));
      restoreFocus();
    };

    if (!affected.length) {
      confirm();
      return;
    }

    setPendingChange({
      title: `Supprimer l’option « ${choice.text.trim() || choice.value} » ?`,
      affected,
      label: 'Supprimer l’option',
      destructive: true,
      confirm,
    });
  }

  function duplicateQuestion() {
    const { id, name } = nextQuestionIdentity();
    const definition = structuredClone(selectedQuestion.definition);
    definition.name = name;
    definition.title = `${getQuestionTitle(selectedQuestion.definition)} (copie)`;
    pendingFocus.current = 'question';
    insertQuestion({ ...selectedQuestion, id, definition }, selectedIndex + 1);
  }

  function deleteQuestion() {
    const { definition } = selectedQuestion;
    const affected = getAffectedConditions(conditions, [definition], { removingQuestions: true });
    const confirm = () => {
      const next = questions[selectedIndex + 1] ?? questions[selectedIndex - 1];
      const changes = clearAffectedConditions(affected);
      changes.set(definition, undefined);
      if (next) pendingFocus.current = 'question';
      else focusPageTitle();
      setPages(applyQuestionChanges(pages, changes));
      setSelectedQuestionId(next?.id);
    };

    if (!affected.length) {
      confirm();
      return;
    }

    setPendingChange({
      title: `Supprimer « ${getQuestionTitle(definition)} » ?`,
      affected,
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

    setPages(pages.map((current) => {
      if (current === destination) return { ...current, elements: destinationElements };
      if (current === page) return { ...current, elements: sourceElements };
      return current;
    }));
    if (!samePage) pendingFocus.current = 'question';
    setActivePageName(destination.name);
    setSelectedQuestionId(question.id);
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

    const destination = pages.find(({ name }) => name === over.id);
    if (destination) moveQuestion(question, destination, destination.elements.length);
  }

  function getConditionSources(target: Question): ConditionSource[] {
    return pages.flatMap((current) => current.elements
      .filter(({ definition }) => definition !== target)
      .map(({ definition }) => {
        let unavailable: string | undefined;
        if (getConditionQuestions(definition, conditions).includes(target)) {
          unavailable = 'créerait un cycle';
        } else if (!canReferenceName(definition.name)) {
          unavailable = 'nom technique incompatible';
        } else if ('choices' in definition && !definition.choices.length) {
          unavailable = 'aucune option';
        }
        return { question: definition, pageTitle: getPageTitle(current), unavailable };
      }));
  }

  return (
    <section className="fq-editor" aria-labelledby={headingId}>
      <header className="fq-editor-header">
        <h1 id={headingId}>Éditeur de formulaires</h1>
        <div className="fq-editor-actions">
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
      <div className="fq-editor-layout">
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
                  key={current.name}
                  page={current}
                  active={current === page}
                  onSelect={() => selectPage(current.name)}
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
                  selectPage(page.name);
                }}>
                  Modifier la page
                </button>
              )}
            </div>
            {page.description && <p className="fq-page-description">{page.description}</p>}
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
                    selected={id === selectedQuestionId}
                    previewQuestions={id === selectedQuestionId ? previewQuestions : undefined}
                    buttonRef={id === selectedQuestionId ? selectedCard : undefined}
                    onSelect={() => setSelectedQuestionId(id)}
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
              <QuestionProperties
                key={selectedQuestion.id}
                question={selectedQuestion.definition}
                isNameUsed={(name) => isNameUsed(name, selectedQuestion.id)}
                requiresRenameConfirmation={selectedDependents.length > 0}
                onChange={updateQuestion}
                onRename={renameQuestion}
                onAddChoice={addChoice}
                onRemoveChoice={removeChoice}
              />
              <ConditionSettings
                key={`condition-${selectedQuestion.id}`}
                question={selectedQuestion.definition}
                condition={conditions.get(selectedQuestion.definition)?.editable}
                sources={getConditionSources(selectedQuestion.definition)}
                onChange={(visibleIf) => updateQuestion({ ...selectedQuestion.definition, visibleIf })}
              />
              <QuestionActions
                key={`${page.name}-${selectedQuestion.id}`}
                index={selectedIndex}
                count={questions.length}
                destinations={pages.filter((current) => current !== page)}
                onReorder={(position) => moveQuestion(selectedQuestion, page, position)}
                onMove={(destination) => moveQuestion(selectedQuestion, destination, destination.elements.length)}
                onDuplicate={duplicateQuestion}
                onDelete={deleteQuestion}
              />
            </>
          ) : (
            <div className="fq-editor-fields">
              <label>
                Titre de la page
                <input
                  ref={pageTitleInput}
                  value={page.title}
                  onChange={(event) => updatePage({ ...page, title: event.target.value })}
                />
              </label>
              <label>
                Description de la page
                <textarea
                  rows={2}
                  value={page.description ?? ''}
                  onChange={(event) => updatePage({ ...page, description: event.target.value })}
                />
              </label>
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
              {pendingChange.affected.length > 0 && (
                <>
                  <p>{hasComplexConditions
                    ? 'Les expressions complexes signalées ci-dessous empêchent cette modification.'
                    : pendingChange.destructive
                      ? 'Les conditions d’affichage des questions suivantes seront retirées.'
                      : 'Le nouveau nom technique sera reporté dans les conditions des questions suivantes.'}
                  </p>
                  <ul>
                    {pendingChange.affected.map(([target, condition]) => (
                      <li key={target.name}>
                        {getQuestionTitle(target)}{!condition.editable && ' (expression complexe)'}
                      </li>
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
  const { isOver, setNodeRef } = useDroppable({ id: page.name, disabled: active });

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
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [destinationName, setDestinationName] = useState('');
  const destination = destinations.find(({ name }) => name === destinationName);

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
            <select value={destinationName} onChange={(event) => setDestinationName(event.target.value)}>
              <option value="" disabled>Choisir une page</option>
              {destinations.map((current) => (
                <option key={current.name} value={current.name}>{getPageTitle(current)}</option>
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
        <button className="fq-editor-button" type="button" onClick={onDuplicate}>Dupliquer</button>
        <button className="fq-editor-button fq-editor-danger" type="button" onClick={onDelete}>
          Supprimer la question
        </button>
      </div>
    </fieldset>
  );
}
