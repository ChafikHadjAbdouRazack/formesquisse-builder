import { useId, useRef, useState } from 'react';
import { settings } from 'survey-core';
import {
  canEditMatrixRowCounts, createMatrixChoice, createMatrixColumn, getChoiceText, getChoiceValue, getSurveyText,
  isEditableChoiceList, isEditableText, textInputTypes,
} from './question-types.js';
import type { CellMatrix, Choice, DynamicMatrix, MatrixColumn, MatrixQuestion } from './question-types.js';

const cellTypes = {
  checkbox: 'Cases à cocher',
  radiogroup: 'Boutons radio',
  dropdown: 'Liste déroulante',
  tagbox: 'Liste à choix multiples',
  text: 'Texte sur une ligne',
  comment: 'Texte long',
  boolean: 'Oui / Non',
  rating: 'Notation',
  slider: 'Curseur',
};

const choiceCellTypes = ['checkbox', 'radiogroup', 'dropdown', 'tagbox'];
const choiceLists = {
  ligne: { title: 'Lignes', label: 'de la ligne', add: 'Ajouter une ligne', remove: 'Supprimer la ligne' },
  colonne: { title: 'Colonnes', label: 'de la colonne', add: 'Ajouter une colonne', remove: 'Supprimer la colonne' },
  option: { title: 'Options communes', label: 'de l’option', add: 'Ajouter une option', remove: 'Supprimer l’option' },
};
type ChoiceListKind = keyof typeof choiceLists;

interface MatrixSettingsProps {
  question: MatrixQuestion;
  nextOptionNumber: number;
  onChange: (question: MatrixQuestion, fromInput?: boolean) => void;
  onAdd: (question: MatrixQuestion) => void;
  onRemove: (question: MatrixQuestion, label: string, restoreFocus: () => void, columnName?: string) => void;
}

export function MatrixSettings(props: MatrixSettingsProps) {
  const { question, nextOptionNumber, onChange, onAdd, onRemove } = props;

  return (
    <>
      {question.type === 'matrixdynamic' ? (
        <DynamicRowSettings question={question} onChange={onChange} />
      ) : (
        <MatrixChoiceList
          kind="ligne"
          choices={question.rows ?? []}
          nextOptionNumber={nextOptionNumber}
          onChange={(rows) => onChange({ ...question, rows }, true)}
          onAdd={(rows) => onAdd({ ...question, rows })}
          onRemove={(rows, label, restoreFocus) => onRemove({ ...question, rows }, label, restoreFocus)}
        />
      )}
      {question.type === 'matrix' ? (
        <MatrixChoiceList
          kind="colonne"
          choices={question.columns ?? []}
          nextOptionNumber={nextOptionNumber}
          onChange={(columns) => onChange({ ...question, columns }, true)}
          onAdd={(columns) => onAdd({ ...question, columns })}
          onRemove={(columns, label, restoreFocus) => onRemove({ ...question, columns }, label, restoreFocus)}
        />
      ) : (
        <MatrixCellSettings {...props} question={question} />
      )}
    </>
  );
}

function MatrixChoiceList({ kind, title, choices, nextOptionNumber, onChange, onAdd, onRemove }: {
  kind: ChoiceListKind;
  title?: string;
  choices: Choice[];
  nextOptionNumber: number;
  onChange: (choices: Choice[]) => void;
  onAdd: (choices: Choice[]) => void;
  onRemove: (choices: Choice[], label: string, restoreFocus: () => void) => void;
}) {
  const addButton = useRef<HTMLButtonElement>(null);
  const labels = choiceLists[kind];

  function changeLabel(choice: Choice, text: string) {
    const definition = typeof choice === 'object' ? choice : { value: choice };
    onChange(choices.map((item) => item === choice ? { ...definition, text } : item));
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{title ?? labels.title}</legend>
      {choices.map((choice, index) => {
        const value = String(getChoiceValue(choice));
        const text = typeof choice === 'object' ? choice.text : undefined;
        return (
          <div className="fq-choice-property" key={value}>
            <label>
              Libellé {labels.label} {index + 1}
              <input
                value={typeof text === 'string' ? text : getChoiceText(choice)}
                readOnly={!isEditableText(text)}
                onChange={(event) => changeLabel(choice, event.target.value)}
              />
            </label>
            <div className="fq-choice-actions">
              <small>Valeur <code>{value}</code></small>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                aria-label={`${labels.remove} ${index + 1}`}
                onClick={() => onRemove(
                  choices.filter((item) => item !== choice), getChoiceText(choice), () => addButton.current?.focus(),
                )}
              >
                Supprimer
              </button>
            </div>
          </div>
        );
      })}
      <button
        className="fq-editor-button"
        type="button"
        ref={addButton}
        onClick={() => onAdd([...choices, createMatrixChoice(kind, nextOptionNumber)])}
      >
        {labels.add}
      </button>
    </fieldset>
  );
}

function MatrixCellSettings({ question, nextOptionNumber, onChange, onAdd, onRemove }: MatrixSettingsProps & { question: CellMatrix }) {
  const addColumn = useRef<HTMLButtonElement>(null);
  const defaultType = question.cellType ?? settings.matrix.defaultCellType;
  const columns = question.columns ?? [];
  const usesCommonChoices = choiceCellTypes.includes(defaultType)
    || columns.some(({ cellType }) => cellType && choiceCellTypes.includes(cellType));

  function withColumn(column: MatrixColumn, changes: Partial<MatrixColumn>): CellMatrix {
    return { ...question, columns: columns.map((item) => item === column ? { ...item, ...changes } : item) };
  }

  return (
    <>
      <CellTypeSetting label="Type de cellule par défaut" value={defaultType} onChange={(cellType) => onChange({ ...question, cellType })} />
      {usesCommonChoices && isEditableChoiceList(question.choices) && (
        <MatrixChoiceList
          kind="option"
          choices={question.choices ?? []}
          nextOptionNumber={nextOptionNumber}
          onChange={(choices) => onChange({ ...question, choices }, true)}
          onAdd={(choices) => onAdd({ ...question, choices })}
          onRemove={(choices, label, restoreFocus) => onRemove({ ...question, choices }, label, restoreFocus)}
        />
      )}
      <fieldset className="fq-option-properties">
        <legend>Colonnes</legend>
        {columns.map((column, index) => {
          const cellType = column.cellType ?? 'default';
          const effectiveType = cellType === 'default' ? defaultType : cellType;
          return (
            <fieldset className="fq-option-properties" key={column.name}>
              <legend>Colonne {index + 1}</legend>
              <label>
                Libellé de la colonne {index + 1}
                <input
                  value={column.title === undefined ? column.name : getSurveyText(column.title)}
                  readOnly={!isEditableText(column.title)}
                  onChange={(event) => onChange(withColumn(column, { title: event.target.value }), true)}
                />
              </label>
              <CellTypeSetting
                label={`Type de cellule de la colonne ${index + 1}`}
                value={cellType}
                inherited={defaultType}
                onChange={(nextType) => onChange(withColumn(column, { cellType: nextType }))}
              />
              {effectiveType === 'text' && isEditableText(column.inputType) && (
                <label>
                  Type de saisie de la colonne {index + 1}
                  <select
                    value={typeof column.inputType === 'string' ? column.inputType : 'text'}
                    onChange={(event) => onChange(withColumn(column, { inputType: event.target.value }))}
                  >
                    <ImportedOption labels={textInputTypes} value={column.inputType} />
                    {Object.entries(textInputTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              )}
              {choiceCellTypes.includes(effectiveType) && (
                !column.choicesByUrl && !column.choicesFromQuestion && isEditableChoiceList(column.choices) ? (
                  <MatrixChoiceList
                    kind="option"
                    title={`Options de la colonne ${index + 1}`}
                    choices={column.choices ?? []}
                    nextOptionNumber={nextOptionNumber}
                    onChange={(choices) => onChange(withColumn(column, { choices }), true)}
                    onAdd={(choices) => onAdd(withColumn(column, { choices }))}
                    onRemove={(choices, label, restoreFocus) => onRemove(
                      withColumn(column, { choices }), label, restoreFocus, column.name,
                    )}
                  />
                ) : (
                  <small className="fq-editor-hint">Options importées conservées dans le JSON.</small>
                )
              )}
              <div className="fq-choice-actions">
                <small>Nom technique <code>{column.name}</code></small>
                <button
                  className="fq-editor-button fq-editor-danger"
                  type="button"
                  aria-label={`Supprimer la colonne ${index + 1}`}
                  onClick={() => onRemove(
                    { ...question, columns: columns.filter((item) => item !== column) },
                    getSurveyText(column.title) || column.name, () => addColumn.current?.focus(), column.name,
                  )}
                >
                  Supprimer
                </button>
              </div>
            </fieldset>
          );
        })}
        <button
          className="fq-editor-button"
          type="button"
          ref={addColumn}
          onClick={() => onAdd({ ...question, columns: [...columns, createMatrixColumn(nextOptionNumber)] })}
        >
          Ajouter une colonne
        </button>
      </fieldset>
    </>
  );
}

function ImportedOption({ labels, value }: { labels: Readonly<Record<string, string>>; value: unknown }) {
  return typeof value === 'string' && !Object.hasOwn(labels, value) && <option value={value}>{value} (réglage importé)</option>;
}

function CellTypeSetting({ label, value, inherited, onChange }: {
  label: string;
  value: string;
  inherited?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {inherited !== undefined && (
          <option value="default">Par défaut ({Object.hasOwn(cellTypes, inherited) ? cellTypes[inherited as keyof typeof cellTypes] : inherited})</option>
        )}
        {(value !== 'default' || inherited === undefined) && <ImportedOption labels={cellTypes} value={value} />}
        {Object.entries(cellTypes).map(([type, title]) => <option key={type} value={type}>{title}</option>)}
      </select>
    </label>
  );
}

const rowCountFields = [
  { name: 'minRowCount', label: 'Nombre minimal de lignes' },
  { name: 'rowCount', label: 'Nombre initial de lignes' },
  { name: 'maxRowCount', label: 'Nombre maximal de lignes' },
] as const;
type RowCountField = (typeof rowCountFields)[number]['name'];

function DynamicRowSettings({ question, onChange }: {
  question: DynamicMatrix;
  onChange: (question: DynamicMatrix, fromInput: boolean) => void;
}) {
  const errorId = useId();
  const inputs = useRef<Partial<Record<RowCountField, HTMLInputElement | null>>>({});
  const [error, setError] = useState<{ field: RowCountField; message: string }>();
  const limit = settings.matrix.maxRowCount;
  const defaults = { minRowCount: 0, rowCount: 2, maxRowCount: limit };

  function updateCounts(field: RowCountField) {
    const [minimum, initial, maximum] = rowCountFields.map(({ name }) => {
      const input = inputs.current[name]!;
      return input.value || input.validity.badInput ? input.valueAsNumber : defaults[name];
    });
    const invalid = [minimum, initial, maximum].some((count) => !Number.isSafeInteger(count) || count < 0 || count > limit);
    const message = invalid || maximum < 1 ? `Saisissez des nombres entiers de 0 à ${limit}, avec un maximum d’au moins une ligne.`
      : minimum > initial || initial > maximum ? 'Le nombre initial doit se situer entre le minimum et le maximum.' : undefined;
    setError(message ? { field, message } : undefined);
    if (message) return;

    const next = { ...question };
    for (const { name } of rowCountFields) {
      const input = inputs.current[name]!;
      if (input.value) next[name] = input.valueAsNumber;
      else delete next[name];
    }
    onChange(next, true);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>Lignes dynamiques</legend>
      {canEditMatrixRowCounts(question) ? rowCountFields.map(({ name, label }) => (
        <label key={name}>
          {label}
          <input
            ref={(input) => { inputs.current[name] = input; }}
            type="number"
            min={name === 'maxRowCount' ? 1 : 0}
            max={limit}
            defaultValue={question[name]}
            placeholder={String(defaults[name])}
            aria-invalid={error?.field === name || undefined}
            aria-describedby={error?.field === name ? errorId : undefined}
            onChange={() => updateCounts(name)}
          />
        </label>
      )) : <small className="fq-editor-hint">Réglages de lignes importés conservés dans le JSON.</small>}
      {error && <p className="fq-field-error" id={errorId} role="status">{error.message}</p>}
    </fieldset>
  );
}
