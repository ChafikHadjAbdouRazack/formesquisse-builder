import { useId, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { isSurveyObject } from './question-types.js';
import type { SurveyElement, SurveyObject } from './question-types.js';
import type { Container, PanelEntry } from './survey-document.js';
import { isDynamicPanel } from './survey-document.js';
import { getElementRows } from './survey-layout.js';

type LayoutChange = (changes: SurveyObject) => void;

const titlePositions = { top: 'Au-dessus de la saisie', bottom: 'Sous la saisie', left: 'À gauche de la saisie' };
const inheritedTitlePositions = { default: 'Hériter', ...titlePositions, hidden: 'Masquer' };
const dimensions = { width: 'Largeur', minWidth: 'Largeur minimale', maxWidth: 'Largeur maximale' };
const maxGridColumns = 24;

function hasChoiceColumns(type: string) {
  return ['radiogroup', 'checkbox', 'imagepicker'].includes(type);
}

export const containerLayoutProperties = ['questionTitleLocation', 'questionTitleWidth', 'gridLayoutColumns'];

export function elementLayoutProperties(definition: SurveyElement) {
  const properties = [...Object.keys(dimensions), 'colSpan'];
  if (definition.type === 'panel') return [...properties, ...containerLayoutProperties];
  properties.push('titleLocation');
  if (definition.type === 'paneldynamic') properties.push('templateQuestionTitleLocation');
  if (hasChoiceColumns(definition.type)) properties.push('colCount');
  return properties;
}

export function FormLayoutSettings({ properties, onChange }: { properties: SurveyObject; onChange: LayoutChange }) {
  const { t } = useEditorLocalization();
  return (
    <fieldset className="fq-editor-panel fq-editor-fields">
      <legend>{t('Mise en page du formulaire')}</legend>
      <SelectSetting label={t('Position des titres par défaut')} value={properties.questionTitleLocation ?? 'top'}
        options={titlePositions} onChange={(questionTitleLocation) => onChange({ questionTitleLocation })} />
      <SelectSetting label={t('Disposition du formulaire')}
        value={properties.gridLayoutEnabled === undefined || properties.gridLayoutEnabled === false ? 'rows'
          : properties.gridLayoutEnabled === true ? 'grid' : undefined}
        options={{ rows: 'Lignes et largeurs individuelles', grid: 'Grille de colonnes' }}
        onChange={(mode) => onChange({ gridLayoutEnabled: mode === 'grid' ? true : undefined })} />
      <p className="fq-editor-hint">{t('Les largeurs de colonnes se règlent dans les propriétés des pages et des panneaux.')}</p>
    </fieldset>
  );
}

export function PageLayoutSettings({ properties, container, grid, onChange }: {
  properties: SurveyObject;
  container: Container;
  grid: boolean;
  onChange: LayoutChange;
}) {
  const { t } = useEditorLocalization();
  return (
    <fieldset className="fq-editor-fields fq-option-properties">
      <legend>{t('Mise en page')}</legend>
      <ContainerLayout properties={properties} container={container} grid={grid} onChange={onChange} />
    </fieldset>
  );
}

export function ElementLayoutSettings({ definition, panel, grid, onChange }: {
  definition: SurveyElement;
  panel?: PanelEntry;
  grid: boolean;
  onChange: LayoutChange;
}) {
  const { t } = useEditorLocalization();
  const dynamic = panel && isDynamicPanel(panel);
  const span = definition.colSpan;
  const editableSpan = span === undefined || typeof span === 'number' && Number.isSafeInteger(span) && span >= 1 && span <= maxGridColumns;
  const optionColumns = definition.colCount ?? (definition.type === 'imagepicker' ? 0 : 1);
  const options = { 0: definition.type === 'imagepicker' ? 'Automatique' : 'Sur une seule ligne', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' };

  return (
    <fieldset className="fq-editor-fields fq-option-properties">
      <legend>{t('Mise en page')}</legend>
      {Object.entries(dimensions).map(([key, label]) => (
        <DimensionSetting propertyKey={key} key={key} label={label} value={definition[key]} onChange={(value) => onChange({ [key]: value })} />
      ))}
      {grid && <>
        {editableSpan ? <IntegerSetting propertyKey="colSpan" label={t('Colonnes occupées')} value={span} min={1} max={maxGridColumns} placeholder={t('Automatique')}
          onChange={(colSpan) => onChange({ colSpan })} /> : <p className="fq-editor-hint">{t('La portée de colonnes importée reste dans le JSON.')}</p>}
        <p className="fq-editor-hint">{t('La grille peut prendre la priorité sur les largeurs individuelles dans le rendu.')}</p>
      </>}
      {panel && !dynamic ? <ContainerLayout properties={definition} container={panel} grid={grid} onChange={onChange} /> : (
        <SelectSetting propertyKey="titleLocation" label={t('Position du titre')} value={definition.titleLocation ?? 'default'} options={inheritedTitlePositions}
          onChange={(value) => onChange({ titleLocation: value === 'default' ? undefined : value })} />
      )}
      {dynamic && <SelectSetting propertyKey="templateQuestionTitleLocation" label={t('Position des titres du modèle')} value={definition.templateQuestionTitleLocation ?? 'default'}
        options={{ default: 'Hériter', ...titlePositions }}
        onChange={(value) => onChange({ templateQuestionTitleLocation: value === 'default' ? undefined : value })} />}
      {hasChoiceColumns(definition.type) && <SelectSetting propertyKey="colCount" label={t('Colonnes des options')} options={options}
        value={typeof optionColumns === 'number' ? String(optionColumns) : optionColumns}
        onChange={(value) => onChange({ colCount: Number(value) })} />}
    </fieldset>
  );
}

function ContainerLayout({ properties, container, grid, onChange }: {
  properties: SurveyObject;
  container: Container;
  grid: boolean;
  onChange: LayoutChange;
}) {
  const { t } = useEditorLocalization();
  const importedColumns = properties.gridLayoutColumns;
  const columns = Array.isArray(importedColumns) && importedColumns.every(isSurveyObject) ? importedColumns : undefined;
  const columnCount = getElementRows(container.elements).reduce((largest, row) => {
    if (row.some(({ definition }) => Boolean(definition.width))) return largest;
    const span = row.reduce((total, { definition: { colSpan } }) => total + (
      typeof colSpan === 'number' && Number.isSafeInteger(colSpan) && colSpan > 0 ? colSpan : 1
    ), 0);
    return Math.max(largest, span);
  }, 0);

  return (
    <>
      <SelectSetting propertyKey="questionTitleLocation" label={t('Position des titres des questions')} value={properties.questionTitleLocation ?? 'default'}
        options={inheritedTitlePositions} onChange={(value) => onChange({ questionTitleLocation: value === 'default' ? undefined : value })} />
      <DimensionSetting propertyKey="questionTitleWidth" label={t('Largeur des titres alignés à gauche')} value={properties.questionTitleWidth}
        onChange={(questionTitleWidth) => onChange({ questionTitleWidth })} />
      {grid && (importedColumns !== undefined && !columns || columnCount > maxGridColumns ? (
        <p className="fq-editor-hint">{t('La configuration de cette grille reste dans le JSON.')}</p>
      ) : columnCount > 0 ? (
        <GridColumns key={columnCount} count={columnCount} columns={columns} onChange={onChange} />
      ) : (
        <p className="fq-editor-hint">{t('Ajoutez des éléments sans largeur individuelle pour régler les colonnes de la grille.')}</p>
      ))}
    </>
  );
}

function DimensionSetting({ propertyKey, label, value, onChange }: {
  propertyKey: string;
  label: string;
  value: unknown;
  onChange: (value?: string) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);
  const editable = value === undefined || typeof value === 'string';

  function isValid(text: string) {
    return !text || CSS.supports('width', text);
  }

  function apply(input: HTMLInputElement) {
    const text = input.value.trim();
    if (!editable || text === (value ?? '') || !isValid(text)) return;
    input.value = text;
    onChange(text || undefined);
  }

  return (
    <div>
      <label data-fq-property={propertyKey}>
        {t(label)}
        <input defaultValue={typeof value === 'string' ? value : ''} placeholder={editable ? t('Automatique, ex. 50% ou 180px') : t('Valeur importée dans le JSON')}
          readOnly={!editable} spellCheck={false} aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => setInvalid(!isValid(event.target.value.trim()))}
          onBlur={(event) => apply(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            apply(event.currentTarget);
          }} />
      </label>
      {invalid && <p className="fq-field-error" id={errorId} role="status">{t('Saisissez une largeur CSS, par exemple 50% ou 180px.')}</p>}
    </div>
  );
}

function GridColumns({ count, columns = [], onChange }: { count: number; columns?: SurveyObject[]; onChange: LayoutChange }) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const [widths, setWidths] = useState<Record<number, string>>({});
  const indices = Array.from({ length: count }, (_, index) => index);
  const total = indices.reduce((sum, index) => sum + (Number(widths[index] ?? getWidth(index)) || 0), 0);
  const invalid = indices.some((index) => {
    const value = widths[index];
    return value !== undefined && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100);
  });
  const automatic = indices.some((index) => !Number(widths[index] ?? getWidth(index)));
  const treatsAsFull = Math.abs(total - 100) < 1e-9;
  const error = invalid ? 'Saisissez un pourcentage de 0 à 100.'
    : total > 100 && !treatsAsFull ? 'La somme des largeurs ne peut pas dépasser 100%.'
    : treatsAsFull && automatic ? 'Laissez une part de la largeur pour chaque colonne automatique.' : undefined;

  function getWidth(index: number) {
    const width = columns[index]?.width;
    return typeof width === 'number' ? width : undefined;
  }

  function updateColumn(index: number, changes: SurveyObject, next: SurveyObject[]) {
    while (next.length <= index) next.push({});
    const column = { ...next[index] };
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined) delete column[key];
      else column[key] = value;
    }
    next[index] = column;
  }

  function applyWidths() {
    const next = [...columns];
    for (const index of indices) {
      const width = widths[index];
      if (width !== undefined && Number(width) !== (getWidth(index) ?? 0)) {
        updateColumn(index, { width: Number(width) || undefined }, next);
      }
    }
    setWidths({});
    if (next.length !== columns.length || next.some((column, index) => column !== columns[index])) {
      onChange({ gridLayoutColumns: next });
    }
  }

  return (
    <fieldset className="fq-editor-fields fq-option-properties">
      <legend data-fq-group="gridLayoutColumns">{t('Colonnes de la grille')}</legend>
      <p className="fq-editor-hint">{t('Laissez une largeur vide pour répartir l’espace restant.')}</p>
      {indices.map((index) => (
        <div className="fq-editor-fields" key={index}>
          <label data-fq-property="width">
            {t('Largeur de la colonne')} {index + 1} (%)
            <input type="number" min={0} max={100} step="any" placeholder={t('Automatique')}
              value={widths[index] ?? getWidth(index) ?? ''}
              aria-describedby={error ? errorId : undefined} aria-invalid={Boolean(error) || undefined}
              onChange={(event) => {
                const value = event.currentTarget.validity.badInput ? 'NaN' : event.currentTarget.value;
                setWidths({ ...widths, [index]: value });
              }} />
          </label>
          <DimensionSetting propertyKey="questionTitleWidth" label={t('Largeur des titres de la colonne {0}', index + 1)} value={columns[index]?.questionTitleWidth}
            onChange={(questionTitleWidth) => {
              const next = [...columns];
              updateColumn(index, { questionTitleWidth }, next);
              onChange({ gridLayoutColumns: next });
            }} />
        </div>
      ))}
      {error && <p className="fq-field-error" id={errorId} role="status">{t(error)}</p>}
      <button type="button" className="fq-editor-button" disabled={Object.keys(widths).length === 0 || Boolean(error)} onClick={applyWidths}>
        {t('Appliquer les largeurs de colonnes')}
      </button>
    </fieldset>
  );
}
