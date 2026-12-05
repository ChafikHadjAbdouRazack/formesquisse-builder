import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useId, useState } from 'react';
import type { Ref } from 'react';

export const questionTypes = {
  text: {
    label: 'Texte',
    description: 'Une réponse libre sur une ligne',
    title: 'Nouvelle question texte',
    icon: 'Aa',
  },
  radiogroup: {
    label: 'Choix unique',
    description: 'Une réponse parmi les options',
    title: 'Nouvelle question à choix unique',
    icon: '◉',
  },
} as const;

export type QuestionType = keyof typeof questionTypes;

interface Choice {
  value: string;
  text: string;
}

export type Question = {
  name: string;
  title: string;
  description?: string;
  isRequired?: boolean;
} & ({ type: 'text' } | { type: 'radiogroup'; choices: Choice[] });

export function getQuestionTitle(question: Question) {
  return question.title.trim() || question.name;
}

export function QuestionRow({ id, index, question, selected, buttonRef, onSelect }: {
  id: number;
  index: number;
  question: Question;
  selected: boolean;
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
          aria-label={question.isRequired ? `${title}, obligatoire` : title}
          aria-pressed={selected}
          onClick={onSelect}
        >
          <span className="fq-question-title">
            {title}
            {question.isRequired && <span className="fq-required" aria-hidden="true"> *</span>}
          </span>
          {question.description && <span className="fq-editor-hint">{question.description}</span>}
          {question.type === 'text' ? (
            <span className="fq-question-input" aria-hidden="true">Votre réponse</span>
          ) : (
            <span className="fq-question-options" aria-hidden="true">
              {question.choices.map((choice) => (
                <span className="fq-question-option" key={choice.value}>{choice.text.trim() || choice.value}</span>
              ))}
            </span>
          )}
        </button>
      </div>
    </li>
  );
}

export function QuestionProperties({ question, isNameUsed, onChange }: {
  question: Question;
  isNameUsed: (name: string) => boolean;
  onChange: (question: Question) => void;
}) {
  const nameErrorId = useId();
  const [nameInput, setNameInput] = useState(question.name);
  const nameError = getNameError(nameInput);

  function getNameError(value: string) {
    const name = value.trim();

    if (!name) return 'Saisissez un nom technique.';
    if (isNameUsed(name)) return 'Ce nom technique est déjà utilisé.';
  }

  function changeName(value: string) {
    setNameInput(value);

    if (!getNameError(value)) {
      onChange({ ...question, name: value.trim() });
    }
  }

  return (
    <div className="fq-editor-fields">
      <label>
        Libellé
        <input value={question.title} onChange={(event) => onChange({ ...question, title: event.target.value })} />
      </label>
      <label>
        Texte d’aide
        <textarea
          rows={2}
          value={question.description ?? ''}
          onChange={(event) => onChange({ ...question, description: event.target.value })}
        />
      </label>
      <div>
        <label>
          Nom technique
          <input
            value={nameInput}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            onChange={(event) => changeName(event.target.value)}
            onBlur={() => !nameError && setNameInput(question.name)}
          />
        </label>
        {nameError && <p className="fq-field-error" id={nameErrorId} role="status">{nameError}</p>}
      </div>
      <label className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.isRequired ?? false}
          onChange={(event) => onChange({ ...question, isRequired: event.target.checked })}
        />
        Réponse obligatoire
      </label>
      {question.type === 'radiogroup' && (
        <fieldset className="fq-option-properties">
          <legend>Options</legend>
          {question.choices.map((choice, index) => (
            <label key={choice.value}>
              Option {index + 1}
              <input
                value={choice.text}
                onChange={(event) => onChange({
                  ...question,
                  choices: question.choices.map((current) => current.value === choice.value
                    ? { ...current, text: event.target.value }
                    : current),
                })}
              />
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
