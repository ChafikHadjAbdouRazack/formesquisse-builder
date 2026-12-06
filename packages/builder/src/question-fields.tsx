import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useId, useRef, useState } from 'react';
import type { Ref } from 'react';
import { canReferenceName } from './question-conditions.js';
import { ChoiceSettings, CommentSettings, RangeSettings } from './question-settings.js';
import {
  getChoiceText, getChoiceValue, getPreservedQuestionProperties, getQuestionTitle, getSurveyText, isChoiceQuestion,
  isEditableQuestion, isEditableText, isRangeQuestion,
} from './question-types.js';
import type { Choice, Question, SurveyElement } from './question-types.js';
import { QuestionPreview } from './survey-view.js';

export function QuestionRow({ id, index, question, selected, previewQuestions, buttonRef, onSelect }: {
  id: number;
  index: number;
  question: SurveyElement;
  selected: boolean;
  previewQuestions?: SurveyElement[];
  buttonRef?: Ref<HTMLButtonElement>;
  onSelect: () => void;
}) {
  const drag = useDraggable({ id, data: { index } });
  const drop = useDroppable({ id });
  const sourceIndex = drop.active?.data.current?.index;
  const dropPosition = drop.isOver && typeof sourceIndex === 'number' && sourceIndex !== index
    ? (sourceIndex < index ? 'after' : 'before')
    : undefined;
  const title = getQuestionTitle(question);
  const editable = isEditableQuestion(question);
  const description = getSurveyText(question.description);

  return (
    <li className="fq-question-slot" ref={drop.setNodeRef} data-drop-position={dropPosition}>
      <div
        className="fq-question-row"
        ref={drag.setNodeRef}
        data-dragging={drag.isDragging || undefined}
        style={drag.transform ? {
          transform: `translate3d(${drag.transform.x}px, ${drag.transform.y}px, 0)`,
        } : undefined}
      >
        <span
          className="fq-drag-handle"
          title="Glisser pour déplacer la question"
          aria-hidden="true"
          ref={drag.setActivatorNodeRef}
          {...drag.listeners}
        />
        <button
          className="fq-question-card"
          type="button"
          ref={buttonRef}
          aria-label={!editable ? `${title}, élément en lecture seule` : question.isRequired ? `${title}, obligatoire` : title}
          aria-pressed={selected}
          onClick={onSelect}
        >
          <span className="fq-question-title">
            {title}
            {question.isRequired === true && <span className="fq-required" aria-hidden="true"> *</span>}
          </span>
          {description && <span className="fq-editor-hint">{description}</span>}
          {editable ? <QuestionSummary question={question} /> : (
            <span className="fq-editor-hint">
              {question.name && question.name !== title && `${question.name} · `}{question.type} · Lecture seule
            </span>
          )}
        </button>
      </div>
      {previewQuestions && <QuestionPreview questions={previewQuestions} />}
    </li>
  );
}

function QuestionSummary({ question }: { question: Question }) {
  if (question.type === 'radiogroup' || question.type === 'checkbox') {
    return (
      <span className="fq-question-options" data-type={question.type} aria-hidden="true">
        {question.choices?.map((choice) => (
          <span className="fq-question-option" key={String(getChoiceValue(choice))}>{getChoiceText(choice)}</span>
        ))}
      </span>
    );
  }

  const type = question.type === 'text' ? question.inputType ?? 'text' : question.type;
  const placeholders = {
    text: 'Votre réponse',
    comment: 'Votre réponse sur plusieurs lignes',
    number: 'Saisir un nombre',
    date: 'Choisir une date',
    dropdown: 'Choisir une option',
  };

  return <span className="fq-question-input" data-type={type} aria-hidden="true">{placeholders[type]}</span>;
}

export function QuestionProperties({
  question, isNameUsed, requiresRenameConfirmation, onChange, onRename, onAddChoice, onRemoveChoice,
}: {
  question: Question;
  isNameUsed: (name: string) => boolean;
  requiresRenameConfirmation: boolean;
  onChange: (question: Question, fromInput?: boolean) => void;
  onRename: (name: string, onFinish: (confirmed: boolean) => void) => void;
  onAddChoice: () => void;
  onRemoveChoice: (choice: Choice, restoreFocus: () => void) => void;
}) {
  const nameErrorId = useId();
  const nameField = useRef<HTMLInputElement>(null);
  const [nameInput, setNameInput] = useState(question.name);
  const nameError = getNameError(nameInput);
  const renamePending = requiresRenameConfirmation && nameInput.trim() !== question.name;

  function updateInput(question: Question) {
    onChange(question, true);
  }

  function getNameError(value: string) {
    const name = value.trim();

    if (!name) return 'Saisissez un nom technique.';
    if (isNameUsed(name)) return 'Ce nom technique est déjà utilisé.';
    if (requiresRenameConfirmation && name !== question.name && !canReferenceName(name)) {
      return 'Ce nom technique est incompatible avec les conditions d’affichage.';
    }
  }

  function changeName(value: string) {
    setNameInput(value);

    if (!requiresRenameConfirmation && !getNameError(value)) {
      updateInput({ ...question, name: value.trim() });
    }
  }

  function confirmName() {
    if (!renamePending || nameError) return;

    const name = nameInput.trim();
    onRename(name, (confirmed) => {
      setNameInput(confirmed ? name : question.name);
      nameField.current?.focus();
    });
  }

  return (
    <div className="fq-editor-fields">
      <label>
        Libellé
        <input
          value={getSurveyText(question.title)}
          readOnly={!isEditableText(question.title)}
          onChange={(event) => updateInput({ ...question, title: event.target.value })}
        />
      </label>
      <label>
        Texte d’aide
        <textarea
          rows={2}
          value={getSurveyText(question.description)}
          readOnly={!isEditableText(question.description)}
          onChange={(event) => updateInput({ ...question, description: event.target.value })}
        />
      </label>
      <div className="fq-name-property">
        <label>
          Nom technique
          <input
            ref={nameField}
            value={nameInput}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            onChange={(event) => changeName(event.target.value)}
            onBlur={() => !renamePending && !nameError && setNameInput(question.name)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && renamePending) {
                event.preventDefault();
                confirmName();
              }
            }}
          />
        </label>
        {nameError && <p className="fq-field-error" id={nameErrorId} role="status">{nameError}</p>}
        {renamePending && !nameError && (
          <button className="fq-editor-button" type="button" onClick={confirmName}>
            Vérifier le renommage
          </button>
        )}
      </div>
      <label className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.isRequired ?? false}
          onChange={(event) => onChange({ ...question, isRequired: event.target.checked })}
        />
        Réponse obligatoire
      </label>
      {question.type === 'comment' && <CommentSettings question={question} onChange={updateInput} />}
      {isRangeQuestion(question) && <RangeSettings question={question} onChange={updateInput} />}
      {isChoiceQuestion(question) && (
        <ChoiceSettings question={question} onChange={updateInput} onAddChoice={onAddChoice} onRemoveChoice={onRemoveChoice} />
      )}
      <PreservedProperties names={getPreservedQuestionProperties(question)} />
    </div>
  );
}

export function PreservedProperties({ names }: { names: string[] }) {
  return names.length > 0 && (
    <p className="fq-editor-hint fq-preserved-properties">
      Propriétés conservées dans le JSON <code>{names.join(', ')}</code>
    </p>
  );
}
