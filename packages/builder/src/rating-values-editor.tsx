import { useId, useRef, useState } from 'react';
import { QuestionRatingModel } from 'survey-core';
import { getChoiceValue, getSurveyText, isEditableText } from './question-types.js';
import type { Choice, ChoiceValue, RatingQuestion } from './question-types.js';

type ValueKind = 'number' | 'string' | 'boolean';
type Row = { id: number; original: Choice; kind: ValueKind; value: string; text: string };

function makeRow(original: Choice, id: number): Row {
  const value = getChoiceValue(original);
  return {
    id, original, kind: typeof value as ValueKind, value: String(value),
    text: typeof original === 'object' ? getSurveyText(original.text) : '',
  };
}

function readValue({ kind, value }: Row): ChoiceValue | undefined {
  if (!value.trim()) return;
  if (kind === 'boolean') return value === 'true';
  if (kind === 'string') return value;
  const number = Number(value);
  if (Number.isFinite(number)) return number;
}

function makeChoice(row: Row, value: ChoiceValue): Choice {
  const { original, text } = row;
  if (typeof original !== 'object') {
    if (text) return { value, text };
    return typeof value === 'number' || value === original ? value : { value };
  }
  if (text === getSurveyText(original.text)) return { ...original, value };
  return { ...original, value, text: text || undefined };
}

export function getInitialRatingValues(question: RatingQuestion): Choice[] {
  const model = new QuestionRatingModel(question.name);
  model.fromJSON(question);
  const values = model.visibleRateValues.map(({ value }) => value as ChoiceValue);
  model.dispose();
  return values;
}

export function RatingValuesEditor({ initial, limit, onApply, onCancel }: {
  initial: Choice[];
  limit: number;
  onApply: (values: Choice[]) => void;
  onCancel: () => void;
}) {
  const errorId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const nextId = useRef(initial.length);
  const [rows, setRows] = useState(() => initial.map(makeRow));
  const values = rows.map(readValue);
  const invalidValues = values.some((value) => value === undefined);
  const duplicates = new Set(values.map(String)).size !== values.length;
  const error = rows.length < 2 || rows.length > limit ? `Renseignez entre 2 et ${limit} notes.`
    : invalidValues ? 'Chaque note doit avoir une valeur valide.'
    : duplicates ? 'Chaque note doit avoir une valeur différente.' : undefined;

  function update(id: number, changes: Partial<Row>) {
    setRows(rows.map((row) => row.id === id ? { ...row, ...changes } : row));
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>Valeurs personnalisées</legend>
      {rows.map(({ id, original, kind, value, text }, index) => (
        <div className="fq-choice-property" key={id}>
          <label>
            Type de valeur de la note {index + 1}
            <select value={kind} onChange={(event) => {
              const kind = event.target.value as ValueKind;
              update(id, kind === 'boolean' ? { kind, value: 'true' } : { kind });
            }}>
              <option value="number">Nombre</option>
              <option value="string">Texte</option>
              <option value="boolean">Booléen</option>
            </select>
          </label>
          <label>
            Valeur de la note {index + 1}
            {kind === 'boolean' ? (
              <select value={value} onChange={(event) => update(id, { value: event.target.value })}>
                <option value="true">Vrai</option>
                <option value="false">Faux</option>
              </select>
            ) : <input value={value} inputMode={kind === 'number' ? 'decimal' : undefined}
                onChange={(event) => update(id, { value: event.target.value })} />}
          </label>
          <label>
            Libellé de la note {index + 1}
            <input value={text} readOnly={typeof original === 'object' && !isEditableText(original.text)}
              onChange={(event) => update(id, { text: event.target.value })} />
          </label>
          <button className="fq-editor-button fq-editor-danger" type="button"
            aria-label={`Retirer la note ${index + 1}`} onClick={() => {
              setRows(rows.filter((row) => row.id !== id));
              addButton.current?.focus();
            }}>
            Retirer
          </button>
        </div>
      ))}
      {error && <p className="fq-field-error" id={errorId} role="status">{error}</p>}
      <div className="fq-editor-actions">
        <button className="fq-editor-button" ref={addButton} type="button" aria-disabled={rows.length >= limit}
          onClick={() => {
            if (rows.length < limit) setRows([...rows, makeRow('', nextId.current++)]);
          }}>
          Ajouter une note
        </button>
        <button className="fq-editor-button" type="button" disabled={Boolean(error)} aria-describedby={error ? errorId : undefined}
          onClick={() => onApply(rows.map((row, index) => makeChoice(row, values[index]!)))}>
          Appliquer les valeurs
        </button>
        <button className="fq-editor-button" type="button" onClick={onCancel}>Annuler la saisie</button>
      </div>
    </fieldset>
  );
}
