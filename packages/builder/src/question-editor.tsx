import { DndContext, PointerSensor, pointerWithin, useDroppable, useSensor } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { QuestionProperties, QuestionRow } from './question-fields.js';
import { createChoice, createQuestion, getQuestionTitle, questionTypes } from './question-types.js';
import type { Question, QuestionType } from './question-types.js';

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

const firstPage: Page = { name: 'page1', title: 'Page 1', elements: [] };

function getPageTitle(page: Page) {
  return page.title.trim() || page.name;
}

export function QuestionEditor() {
  const headingId = useId();
  const [pages, setPages] = useState([firstPage]);
  const [activePageName, setActivePageName] = useState(firstPage.name);
  const [selectedQuestionId, setSelectedQuestionId] = useState<number>();
  const [announcement, setAnnouncement] = useState('');
  const nextPageNumber = useRef(2);
  const nextQuestionNumber = useRef(1);
  const pageTitleInput = useRef<HTMLInputElement>(null);
  const selectedCard = useRef<HTMLButtonElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const pendingFocus = useRef<'page' | 'question'>(null);
  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 6 } });
  const page = pages.find(({ name }) => name === activePageName) ?? pages[0];
  const questions = page.elements;
  const selectedIndex = questions.findIndex(({ id }) => id === selectedQuestionId);
  const selectedQuestion = questions[selectedIndex];

  useLayoutEffect(() => {
    if (pendingFocus.current === 'page') pageTitleInput.current?.focus();
    if (pendingFocus.current === 'question') selectedCard.current?.focus();
    pendingFocus.current = null;
  });

  function selectPage(name: string) {
    setActivePageName(name);
    setSelectedQuestionId(undefined);
  }

  function addPage() {
    const number = nextPageNumber.current++;
    const next = { name: `page${number}`, title: `Page ${number}`, elements: [] };
    pendingFocus.current = 'page';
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
    deleteDialog.current?.close();
    pendingFocus.current = 'page';
    setPages(remaining);
    selectPage(next.name);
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

  function addChoice() {
    const { definition, nextChoiceNumber } = selectedQuestion;
    if (!('choices' in definition)) return;

    updateQuestion({ ...definition, choices: [...definition.choices, createChoice(nextChoiceNumber)] }, nextChoiceNumber + 1);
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
    const elements = questions.filter(({ id }) => id !== selectedQuestionId);
    const next = elements[Math.min(selectedIndex, elements.length - 1)];
    pendingFocus.current = next ? 'question' : 'page';
    updatePage({ ...page, elements });
    setSelectedQuestionId(next?.id);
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

  const questionCount = questions.length === 1 ? '1 question' : `${questions.length} questions`;

  return (
    <section className="fq-editor" aria-labelledby={headingId}>
      <h1 id={headingId}>Éditeur de formulaires</h1>
      <div className="fq-editor-layout">
        <aside className="fq-editor-panel" aria-labelledby={`${headingId}-palette`}>
          <h2 id={`${headingId}-palette`}>Types de questions</h2>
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
        </aside>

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
                  pendingFocus.current = 'page';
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
                    buttonRef={id === selectedQuestionId ? selectedCard : undefined}
                    onSelect={() => setSelectedQuestionId(id)}
                  />
                ))}
              </ul>
            )}
          </section>
        </DndContext>

        <aside className="fq-editor-panel" aria-labelledby={`${headingId}-properties`}>
          <h2 id={`${headingId}-properties`}>Propriétés</h2>
          {selectedQuestion ? (
            <>
              <QuestionProperties
                key={selectedQuestion.id}
                question={selectedQuestion.definition}
                isNameUsed={(name) => isNameUsed(name, selectedQuestion.id)}
                onChange={updateQuestion}
                onAddChoice={addChoice}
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
                onClick={() => questions.length ? deleteDialog.current?.showModal() : deletePage()}
              >
                Supprimer la page
              </button>
            </div>
          )}
        </aside>
      </div>

      <p className="fq-editor-status" role="status">{announcement}</p>
      <dialog
        className="fq-delete-dialog"
        ref={deleteDialog}
        aria-labelledby={`${headingId}-delete-title`}
        aria-describedby={`${headingId}-delete-description`}
      >
        <h2 id={`${headingId}-delete-title`}>Supprimer « {getPageTitle(page)} » ?</h2>
        <p id={`${headingId}-delete-description`}>
          La suppression de cette page supprimera aussi son contenu ({questionCount}).
        </p>
        <div className="fq-editor-actions">
          <button className="fq-editor-button" type="button" onClick={() => deleteDialog.current?.close()}>
            Annuler
          </button>
          <button className="fq-editor-button fq-editor-danger" type="button" onClick={deletePage}>
            Supprimer la page
          </button>
        </div>
      </dialog>
    </section>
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
