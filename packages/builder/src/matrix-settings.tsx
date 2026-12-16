import { useId, useRef, useState } from 'react';
import { settings } from 'survey-core';
import { useEditorLocalization } from './editor-localization.js';
import { choiceSourceModes } from './choice-settings.js';
import type { ChoiceSource } from './choice-settings.js';
import { ExpressionSettings, InputExpressionSetting } from './input-expression-setting.js';
import { SelectSetting } from './question-settings.js';
import {
  canEditMatrixRowCounts, createMatrixChoice, createMatrixColumn, getChoiceText, getChoiceValue, getSurveyText,
  isEditableChoiceList, isEditableText, isNumericInput, isSurveyObject, textInputTypes,
} from './question-types.js';
import type { CellMatrix, Choice, DynamicMatrix, MatrixColumn, MatrixQuestion, SurveyObject } from './question-types.js';
import { canInsertReference } from './survey-calculations.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';
import { applySettings } from './survey-settings.js';
import { ValidatorSettings } from './validation-settings.js';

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

const cellExpressionFields = [
  ['visibleIf', 'Afficher la cellule si'],
  ['enableIf', 'Activer la cellule si'],
  ['requiredIf', 'Exiger une réponse dans la cellule si'],
] as const;
const choiceExpressionFields = [
  ['choicesVisibleIf', 'Filtrer les choix de la cellule si'],
  ['choicesEnableIf', 'Activer les choix de la cellule si'],
] as const;
const boundExpressionFields = [
  ['minValueExpression', 'Minimum calculé de la cellule'],
  ['maxValueExpression', 'Maximum calculé de la cellule'],
] as const;

function matrixRowReferences(matrix: CellMatrix, references: SurveyReferenceOptions): SurveyReferenceOptions {
  const local = [
    matrix.type === 'matrixdynamic' ? { name: 'rowIndex', title: 'Numéro de la ligne' } : { name: 'rowName', title: 'Valeur de la ligne' },
    ...(matrix.columns ?? []).filter(({ name }) => !name.includes('.') && canInsertReference(`row.${name}`))
      .map(({ name, title }) => ({ name: `row.${name}`, title: getSurveyText(title) || name })),
  ];
  const localNames = new Set(local.map(({ name }) => name.toLowerCase()));
  return { ...references, answers: [...local, ...references.answers.filter(({ name }) => !localNames.has(name.toLowerCase()))] };
}

interface MatrixSettingsProps {
  question: MatrixQuestion;
  references: SurveyReferenceOptions;
  sources: ChoiceSource[];
  showValidators: boolean;
  nextOptionNumber: number;
  onChange: (question: MatrixQuestion, fromInput?: boolean) => void;
  onAdd: (question: MatrixQuestion) => void;
  onRemove: (question: MatrixQuestion, label: string, restoreFocus: () => void, columnName?: string) => void;
}

export function MatrixSettings(props: MatrixSettingsProps) {
  const { t } = useEditorLocalization();
  const { question, references, showValidators, nextOptionNumber, onChange, onAdd, onRemove } = props;
  const itemReferences = { ...references, answers: [
    { name: 'item', title: 'Valeur de la ligne ou de la colonne' },
    ...references.answers.filter(({ name }) => name.toLowerCase() !== 'item'),
  ] };
  const rowReferences = question.type === 'matrix' ? itemReferences
    : matrixRowReferences(question, question.type === 'matrixdynamic' ? references : itemReferences);
  const canSetCount = !question.dataSource && !(isSurveyObject(question.bindings) && question.bindings.rowCount);

  return (
    <>
      <details className="fq-option-properties">
        <summary>{t('Expressions de la matrice')}</summary>
        <div className="fq-editor-fields">
          <InputExpressionSetting propertyKey="rowsVisibleIf" label={t('Filtrer les lignes si')} value={question.rowsVisibleIf} references={rowReferences}
            onChange={(rowsVisibleIf) => onChange(applySettings(question, { rowsVisibleIf }))} />
          <InputExpressionSetting propertyKey="columnsVisibleIf" label={t('Filtrer les colonnes si')} value={question.columnsVisibleIf} references={itemReferences}
            onChange={(columnsVisibleIf) => onChange(applySettings(question, { columnsVisibleIf }))} />
          {question.type === 'matrixdynamic' && canSetCount && (
            <InputExpressionSetting propertyKey="rowCountExpression" label={t('Nombre de lignes calculé')} value={question.rowCountExpression} references={references}
              onChange={(rowCountExpression) => onChange(applySettings(question, { rowCountExpression }))} />
          )}
          {question.type === 'matrix' && showValidators
            && (question.eachRowRequired === undefined || typeof question.eachRowRequired === 'boolean') && (
            <label data-fq-property="eachRowRequired" className="fq-required-checkbox">
              <input type="checkbox" checked={question.eachRowRequired === true}
                onChange={(event) => onChange(applySettings(question, { eachRowRequired: event.target.checked || undefined }))} />
              {t('Exiger une réponse sur chaque ligne')}
            </label>
          )}
        </div>
      </details>
      {question.type === 'matrixdynamic' ? (
        <DynamicRowSettings question={question} onChange={onChange} />
      ) : (
        <MatrixChoiceList
          kind="ligne"
          choices={question.rows ?? []}
          references={rowReferences}
          rowEnable={question.type === 'matrixdropdown'}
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
          references={itemReferences}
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

function MatrixChoiceList({ kind, title, choices, references, rowEnable, nextOptionNumber, onChange, onAdd, onRemove }: {
  kind: ChoiceListKind;
  title?: string;
  choices: Choice[];
  references?: SurveyReferenceOptions;
  rowEnable?: boolean;
  nextOptionNumber: number;
  onChange: (choices: Choice[]) => void;
  onAdd: (choices: Choice[]) => void;
  onRemove: (choices: Choice[], label: string, restoreFocus: () => void) => void;
}) {
  const { t } = useEditorLocalization();
  const addButton = useRef<HTMLButtonElement>(null);
  const labels = choiceLists[kind];

  return (
    <fieldset className="fq-option-properties">
      <legend data-fq-group={{ ligne: 'rows', colonne: 'columns', option: 'choices' }[kind]}>{t(title ?? labels.title)}</legend>
      {choices.map((choice, index) => {
        const value = String(getChoiceValue(choice));
        const definition = typeof choice === 'object' ? choice : { value: choice };
        const text = typeof choice === 'object' ? choice.text : undefined;
        const itemLabel = `${kind === 'ligne' ? 'la ligne' : 'la colonne'} ${index + 1}`;
        const expressions: [string, string][] = [['visibleIf', `Afficher ${itemLabel} si`]];
        if (rowEnable) expressions.push(['enableIf', `Activer ${itemLabel} si`]);
        return (
          <div className="fq-choice-property" key={value}>
            <label data-fq-property="text">
              {t('Libellé')} {t(labels.label)} {index + 1}
              <input
                value={typeof text === 'string' ? text : getChoiceText(choice)}
                readOnly={!isEditableText(text)}
                onChange={(event) => onChange(choices.map((item) => item === choice ? { ...definition, text: event.target.value } : item))}
              />
            </label>
            {references && (
              <details className="fq-option-properties">
                <summary>{t('Visibilité')} {t(labels.label)} {index + 1}</summary>
                <ExpressionSettings definition={definition} fields={expressions}
                  references={references} onChange={(changes) => onChange(choices.map((item) =>
                    item === choice ? applySettings(definition, changes) : item))} />
              </details>
            )}
            <div className="fq-choice-actions">
              <small>{t('Valeur')} <code>{value}</code></small>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                aria-label={`${t(labels.remove)} ${index + 1}`}
                onClick={() => onRemove(
                  choices.filter((item) => item !== choice), getChoiceText(choice), () => addButton.current?.focus(),
                )}
              >
                {t('Supprimer')}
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
        {t(labels.add)}
      </button>
    </fieldset>
  );
}

function MatrixCellSettings({ question, references, sources, showValidators, nextOptionNumber, onChange, onAdd, onRemove }: MatrixSettingsProps & { question: CellMatrix }) {
  const { t } = useEditorLocalization();
  const addColumn = useRef<HTMLButtonElement>(null);
  const defaultType = question.cellType ?? settings.matrix.defaultCellType;
  const columns = question.columns ?? [];
  const usesCommonChoices = choiceCellTypes.includes(defaultType)
    || columns.some(({ cellType }) => cellType && choiceCellTypes.includes(cellType));

  function withColumn(column: MatrixColumn, changes: SurveyObject): CellMatrix {
    return { ...question, columns: columns.map((item) => item === column ? applySettings(item, changes) : item) };
  }

  return (
    <>
      <CellTypeSetting label={t('Type de cellule par défaut')} value={defaultType} onChange={(cellType) => onChange({ ...question, cellType })} />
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
        <legend data-fq-group="columns">{t('Colonnes')}</legend>
        {columns.map((column, index) => {
          const cellType = column.cellType ?? 'default';
          const effectiveType = cellType === 'default' ? defaultType : cellType;
          return (
            <fieldset className="fq-option-properties" key={column.name}>
              <legend>{t('Colonne')} {index + 1}</legend>
              <label data-fq-property="title">
                {t('Libellé de la colonne')} {index + 1}
                <input
                  value={column.title === undefined ? column.name : getSurveyText(column.title)}
                  readOnly={!isEditableText(column.title)}
                  onChange={(event) => onChange(withColumn(column, { title: event.target.value }), true)}
                />
              </label>
              <CellTypeSetting
                label={t('Type de cellule de la colonne {0}', index + 1)}
                value={cellType}
                inherited={defaultType}
                onChange={(nextType) => onChange(withColumn(column, { cellType: nextType }))}
              />
              {effectiveType === 'text' && isEditableText(column.inputType) && (
                <label data-fq-property="inputType">
                  {t('Type de saisie de la colonne')} {index + 1}
                  <select
                    value={typeof column.inputType === 'string' ? column.inputType : 'text'}
                    onChange={(event) => onChange(withColumn(column, { inputType: event.target.value }))}
                  >
                    <ImportedOption labels={textInputTypes} value={column.inputType} />
                    {Object.entries(textInputTypes).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                  </select>
                </label>
              )}
              {choiceCellTypes.includes(effectiveType) && (
                !column.choicesByUrl && !column.choicesFromQuestion && isEditableChoiceList(column.choices) ? (
                  <MatrixChoiceList
                    kind="option"
                    title={t('Options de la colonne {0}', index + 1)}
                    choices={column.choices ?? []}
                    nextOptionNumber={nextOptionNumber}
                    onChange={(choices) => onChange(withColumn(column, { choices }), true)}
                    onAdd={(choices) => onAdd(withColumn(column, { choices }))}
                    onRemove={(choices, label, restoreFocus) => onRemove(
                      withColumn(column, { choices }), label, restoreFocus, column.name,
                    )}
                  />
                ) : (
                  <small className="fq-editor-hint">{t('Options importées conservées dans le JSON.')}</small>
                )
              )}
              <MatrixColumnExpressions column={column} matrix={question} effectiveType={effectiveType}
                references={references} sources={sources} showValidators={showValidators}
                onChange={(changes) => onChange(withColumn(column, changes))} />
              <div className="fq-choice-actions">
                <small>{t('Nom technique')} <code>{column.name}</code></small>
                <button
                  className="fq-editor-button fq-editor-danger"
                  type="button"
                  aria-label={t('Supprimer la colonne {0}', index + 1)}
                  onClick={() => onRemove(
                    { ...question, columns: columns.filter((item) => item !== column) },
                    getSurveyText(column.title) || column.name, () => addColumn.current?.focus(), column.name,
                  )}
                >
                  {t('Supprimer')}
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
          {t('Ajouter une colonne')}
        </button>
      </fieldset>
    </>
  );
}

function MatrixColumnExpressions({ column, matrix, effectiveType, references, sources, showValidators, onChange }: {
  column: MatrixColumn;
  matrix: CellMatrix;
  effectiveType: string;
  references: SurveyReferenceOptions;
  sources: ChoiceSource[];
  showValidators: boolean;
  onChange: (changes: SurveyObject) => void;
}) {
  const { t } = useEditorLocalization();
  const cellReferences = matrixRowReferences(matrix, references);
  const choiceReferences = { ...cellReferences, answers: [
    { name: 'item', title: 'Valeur du choix' }, ...cellReferences.answers.filter(({ name }) => name.toLowerCase() !== 'item'),
  ] };
  const linked = typeof column.choicesFromQuestion === 'string' ? column.choicesFromQuestion : '';
  const canSelectSource = !column.choicesByUrl && !column.choiceValuesFromQuestion && !column.choiceTextsFromQuestion
    && isEditableText(column.choicesFromQuestion);

  return (
    <details className="fq-option-properties">
      <summary>{t('Expressions et validations des cellules')}</summary>
      <div className="fq-editor-fields">
        <p className="fq-editor-hint">
          {t('Ces réglages s’appliquent à la colonne. Pour cibler une seule cellule, indiquez aussi sa ligne avec')}
          {' '}<code>{matrix.type === 'matrixdynamic' ? t('{rowIndex}') : t('{rowName}')}</code>.
        </p>
        <ExpressionSettings definition={column} fields={showValidators ? cellExpressionFields : cellExpressionFields.slice(0, 2)}
          references={cellReferences} onChange={onChange} />
        {effectiveType === 'text' && isNumericInput(column.inputType) && (
          <ExpressionSettings definition={column} fields={boundExpressionFields} references={cellReferences} onChange={onChange} />
        )}
        {choiceCellTypes.includes(effectiveType) && (
          <>
            {canSelectSource && <label data-fq-property="choicesFromQuestion">
              {t('Source des choix de la cellule')}
              <select value={linked} onChange={(event) => onChange({ choicesFromQuestion: event.target.value || undefined })}>
                <option value="">{t('Options de la matrice ou de la colonne')}</option>
                {sources.map(({ name, title }) => <option key={name} value={name}>{title} ({name})</option>)}
                {linked && !sources.some(({ name }) => name === linked) && <option value={linked}>{linked} {t('(source importée)')}</option>}
              </select>
            </label>}
            {linked && canSelectSource && (
              <SelectSetting propertyKey="choicesFromQuestionMode" label={t('Choix à reprendre dans la cellule')} value={column.choicesFromQuestionMode ?? 'all'}
                options={choiceSourceModes} onChange={(choicesFromQuestionMode) => onChange({ choicesFromQuestionMode })} />
            )}
            {!column.choicesFromQuestion && <ExpressionSettings definition={column} fields={choiceExpressionFields}
              references={choiceReferences} onChange={onChange} />}
          </>
        )}
        {showValidators && (
          <>
            <label data-fq-property="requiredErrorText">
              {t('Message pour une cellule obligatoire')}
              <input value={getSurveyText(column.requiredErrorText)} readOnly={!isEditableText(column.requiredErrorText)}
                onChange={(event) => onChange({ requiredErrorText: event.target.value || undefined })} />
            </label>
            <ValidatorSettings value={column.validators} questionType={effectiveType}
              legend={t('Validations des cellules')} references={cellReferences}
              onChange={(validators) => onChange({ validators })} />
          </>
        )}
      </div>
    </details>
  );
}

function ImportedOption({ labels, value }: { labels: Readonly<Record<string, string>>; value: unknown }) {
  const { t } = useEditorLocalization();
  return typeof value === 'string' && !Object.hasOwn(labels, value) && <option value={value}>{value} {t('(réglage importé)')}</option>;
}

function CellTypeSetting({ label, value, inherited, onChange }: {
  label: string;
  value: string;
  inherited?: string;
  onChange: (value: string) => void;
}) {
  const { t } = useEditorLocalization();
  return (
    <label data-fq-property="cellType">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {inherited !== undefined && (
          <option value="default">{t('Par défaut (')}{Object.hasOwn(cellTypes, inherited) ? cellTypes[inherited as keyof typeof cellTypes] : inherited})</option>
        )}
        {(value !== 'default' || inherited === undefined) && <ImportedOption labels={cellTypes} value={value} />}
        {Object.entries(cellTypes).map(([type, title]) => <option key={type} value={type}>{t(title)}</option>)}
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
  const { t } = useEditorLocalization();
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
      <legend>{t('Lignes dynamiques')}</legend>
      {canEditMatrixRowCounts(question) ? rowCountFields.map(({ name, label }) => (
        <label data-fq-property={name} key={name}>
          {t(label)}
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
      )) : <small className="fq-editor-hint">{t('Réglages de lignes importés conservés dans le JSON.')}</small>}
      {error && <p className="fq-field-error" id={errorId} role="status">{error.message}</p>}
    </fieldset>
  );
}
