import { useId, useRef, useState } from 'react';
import { settings } from 'survey-core';
import { useEditorLocalization } from './editor-localization.js';
import { canEditRatingScale, getSurveyText, isEditableChoiceList, isEditableText, ratingFormats, textInputTypes } from './question-types.js';
import type { ImagePickerQuestion, MultipleTextQuestion, RankingQuestion, RatingQuestion, TextItem } from './question-types.js';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { getInitialRatingValues, RatingValuesEditor } from './rating-values-editor.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';
import { ValidatorSettings } from './validation-settings.js';

const scaleFields = [
  { name: 'rateMin', label: 'Note minimale', fallback: 1 },
  { name: 'rateMax', label: 'Note maximale', fallback: 5 },
  { name: 'rateStep', label: 'Pas de notation', fallback: 1 },
] as const;
type ScaleField = (typeof scaleFields)[number]['name'];
type RatingFormat = keyof typeof ratingFormats;

function ratingLimit(format: RatingFormat) {
  return Math.min(format === 'smileys' ? 10 : Infinity, settings.ratingMaximumRateValueCount);
}

function numberSetting(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

function scaleError(minimum: number, maximum: number, step: number, format: RatingFormat) {
  if (![minimum, maximum, step].every(Number.isFinite) || step < 0.1) {
    return 'Saisissez des nombres valides et un pas supérieur ou égal à 0,1.';
  }
  const intervals = (maximum - minimum) / step;
  if (intervals < 1 - 1e-9) return 'L’échelle doit contenir au moins deux notes.';
  const limit = ratingLimit(format);
  if (Math.floor(intervals + 1e-9) + 1 > limit) return `L’échelle peut contenir jusqu’à ${limit} notes avec ce format.`;
}

export function RatingSettings({ question, onChange }: {
  question: RatingQuestion;
  onChange: (question: RatingQuestion, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const inputs = useRef<Partial<Record<ScaleField, HTMLInputElement | null>>>({});
  const [error, setError] = useState<{ field: ScaleField | 'rateType'; message: string }>();
  const [editingValues, setEditingValues] = useState(false);
  const valuesButton = useRef<HTMLButtonElement>(null);
  const editableScale = canEditRatingScale(question);
  const rateValues = question.rateValues;
  const editableValues = isEditableChoiceList(rateValues);
  const customValues = editableValues ? rateValues : undefined;
  const importedFormat = question.rateDisplayMode;
  const format = question.rateType ?? (importedFormat === 'stars' || importedFormat === 'smileys' ? importedFormat : 'labels');

  function updateScale(field: ScaleField) {
    const [minimum, maximum, step] = scaleFields.map(({ name, fallback }) => {
      const input = inputs.current[name]!;
      return !input.value && !input.validity.badInput ? fallback : input.valueAsNumber;
    });
    const message = scaleError(minimum, maximum, step, format);
    setError(message ? { field, message } : undefined);
    if (message) return;

    const next = { ...question };
    for (const { name } of scaleFields) {
      const input = inputs.current[name]!;
      next[name] = input.value ? input.valueAsNumber : undefined;
    }
    onChange(next, true);
  }

  function updateFormat(rateType: RatingFormat) {
    const limit = ratingLimit(rateType);
    const message = customValues && customValues.length > limit
      ? `L’échelle peut contenir jusqu’à ${limit} notes avec ce format.`
      : editableScale && scaleError(question.rateMin ?? 1, question.rateMax ?? 5, question.rateStep ?? 1, rateType);
    setError(message ? { field: 'rateType', message } : undefined);
    if (!message) onChange({ ...question, rateType, rateDisplayMode: importedFormat === undefined ? undefined : rateType });
  }

  function closeValues() {
    setEditingValues(false);
    valuesButton.current?.focus();
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Échelle de notation')}</legend>
      <label data-fq-property="rateType">
        {t('Format de notation')}
        <select
          value={format}
          disabled={editingValues}
          aria-invalid={error?.field === 'rateType' || undefined}
          aria-describedby={error?.field === 'rateType' ? errorId : undefined}
          onChange={(event) => updateFormat(event.target.value as RatingFormat)}
        >
          {Object.entries(ratingFormats).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
      </label>
      <SelectSetting propertyKey="displayMode" label={t('Présentation de la notation')} value={question.displayMode ?? 'auto'}
        options={{ auto: 'Automatique', buttons: 'Échelle visible', dropdown: 'Liste déroulante' }}
        onChange={(displayMode) => onChange({ ...question, displayMode })} />
      {editableScale && scaleFields.map(({ name, label, fallback }) => (
        <label data-fq-property={name} key={name}>
          {t(label)}
          <input
            ref={(input) => { inputs.current[name] = input; }}
            type="number"
            step="any"
            defaultValue={question[name]}
            placeholder={String(fallback)}
            disabled={editingValues}
            aria-invalid={error?.field === name || undefined}
            aria-describedby={error?.field === name ? errorId : undefined}
            onChange={() => updateScale(name)}
          />
        </label>
      ))}
      {error && <p className="fq-field-error" id={errorId} role="status">{t(error.message)}</p>}
      {editableValues && (
        <div className="fq-editor-actions" data-fq-property="rateValues autoGenerate">
          <button className="fq-editor-button" ref={valuesButton} type="button"
            aria-expanded={editingValues} onClick={() => {
              setError(undefined);
              setEditingValues(!editingValues);
            }}>
            {t('Modifier les valeurs personnalisées')}
          </button>
          {!editingValues && (Boolean(customValues?.length) || question.autoGenerate === false) && (
            <button className="fq-editor-button" type="button" onClick={() => {
              setError(undefined);
              onChange({ ...question, autoGenerate: true, rateValues: undefined });
              valuesButton.current?.focus();
            }}>
              {t('Revenir à une échelle générée')}
            </button>
          )}
        </div>
      )}
      {editingValues && (
        <RatingValuesEditor initial={customValues?.length ? customValues : getInitialRatingValues(question)}
          limit={ratingLimit(format)} onCancel={closeValues} onApply={(rateValues) => {
            onChange({ ...question, autoGenerate: false, rateValues });
            closeValues();
          }} />
      )}
      {([
        ['minRateDescription', 'mininumRateDescription', 'Libellé de la première note'],
        ['maxRateDescription', 'maximumRateDescription', 'Libellé de la dernière note'],
      ] as const).map(([name, alias, label]) => (
        <label data-fq-property={name} key={name}>
          {t(label)}
          <input
            value={getSurveyText(question[name] ?? question[alias])}
            readOnly={question[alias] !== undefined || !isEditableText(question[name])}
            onChange={(event) => onChange({ ...question, [name]: event.target.value }, true)}
          />
        </label>
      ))}
    </fieldset>
  );
}

export function RankingSettings({ question, onChange }: {
  question: RankingQuestion;
  onChange: (question: RankingQuestion, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  const minimum = numberSetting(question.minSelectedChoices) ?? 0;
  const maximum = numberSetting(question.maxSelectedChoices) ?? 0;
  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Mode de classement')}</legend>
      <label data-fq-property="selectToRankEnabled" className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.selectToRankEnabled ?? false}
          onChange={(event) => onChange({ ...question, selectToRankEnabled: event.target.checked })}
        />
        {t('Autoriser un classement partiel')}
      </label>
      {question.selectToRankEnabled && (
        <>
          <label data-fq-property="selectToRankAreasLayout">
            {t('Disposition des listes')}
            <select value={question.selectToRankAreasLayout ?? 'horizontal'}
              onChange={(event) => onChange({
                ...question, selectToRankAreasLayout: event.target.value as RankingQuestion['selectToRankAreasLayout'],
              })}>
              <option value="horizontal">{t('Côte à côte')}</option>
              <option value="vertical">{t('L’une sous l’autre')}</option>
            </select>
          </label>
          {question.selectToRankAreasLayout !== 'vertical' && (
            <label data-fq-property="selectToRankSwapAreas" className="fq-required-checkbox">
              <input type="checkbox" checked={question.selectToRankSwapAreas === true}
                onChange={(event) => onChange({ ...question, selectToRankSwapAreas: event.target.checked })} />
              {t('Inverser les listes')}
            </label>
          )}
          <IntegerSetting propertyKey="minSelectedChoices" label={t('Nombre minimal d’options à classer')} min={0} placeholder="0"
            max={maximum || undefined} value={numberSetting(question.minSelectedChoices)}
            onChange={(minSelectedChoices) => onChange({ ...question, minSelectedChoices }, true)} />
          <IntegerSetting propertyKey="maxSelectedChoices" label={t('Nombre maximal d’options classées')} min={0} placeholder={t('0 (sans limite)')}
            value={numberSetting(question.maxSelectedChoices)}
            onChange={(maxSelectedChoices) => onChange({ ...question, maxSelectedChoices }, true)} />
          {maximum > 0 && minimum > maximum && (
            <p className="fq-field-error" role="status">{t('Le maximum doit être supérieur ou égal au minimum.')}</p>
          )}
          {([
            ['selectToRankEmptyUnrankedAreaText', 'Texte de la liste classée vide'],
            ['selectToRankEmptyRankedAreaText', 'Texte de la liste à classer vide'],
          ] as const).map(([name, label]) => (
            <label data-fq-property={name} key={name}>
              {t(label)}
              <input value={getSurveyText(question[name])} readOnly={!isEditableText(question[name])}
                onChange={(event) => onChange({ ...question, [name]: event.target.value || undefined }, true)} />
            </label>
          ))}
        </>
      )}
    </fieldset>
  );
}

export function ImagePickerSettings({ question, onChange }: {
  question: ImagePickerQuestion;
  onChange: (question: ImagePickerQuestion, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Affichage des images')}</legend>
      <SelectSetting propertyKey="contentMode" label={t('Type de média des options')} value={question.contentMode ?? 'image'}
        options={{ image: 'Images', video: 'Vidéos' }}
        onChange={(contentMode) => onChange({ ...question, contentMode, showLabel: contentMode === 'video' ? true : question.showLabel })} />
      <label data-fq-property="multiSelect" className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.multiSelect ?? false}
          onChange={(event) => onChange({ ...question, multiSelect: event.target.checked })}
        />
        {t('Autoriser plusieurs images')}
      </label>
      <label data-fq-property="showLabel" className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.showLabel ?? false}
          onChange={(event) => onChange({ ...question, showLabel: event.target.checked })}
        />
        {t('Afficher les libellés')}
      </label>
      <label data-fq-property="imageFit">
        {t('Ajustement des images')}
        <select
          value={question.imageFit ?? 'contain'}
          onChange={(event) => onChange({ ...question, imageFit: event.target.value as ImagePickerQuestion['imageFit'] })}
        >
          <option value="contain">{t('Image entière')}</option>
          <option value="cover">{t('Recadrer')}</option>
          <option value="fill">{t('Étirer')}</option>
          <option value="none">{t('Taille d’origine')}</option>
        </select>
      </label>
      {([
        ['imageWidth', 'Largeur des options (px)', 'Automatique'],
        ['imageHeight', 'Hauteur des options (px)', 'Automatique'],
      ] as const).map(([name, label, placeholder]) => (
        <IntegerSetting propertyKey={name} key={name} label={t(label)} value={numberSetting(question[name])} placeholder={t(placeholder)} min={0}
          onChange={(value) => onChange({ ...question, [name]: value }, true)} />
      ))}
      <details>
        <summary>{t('Dimensions adaptatives')}</summary>
        {([
          ['minImageWidth', 'Largeur minimale des options (px)', '200'],
          ['maxImageWidth', 'Largeur maximale des options (px)', '3000'],
          ['minImageHeight', 'Hauteur minimale des options (px)', '133'],
          ['maxImageHeight', 'Hauteur maximale des options (px)', '3000'],
        ] as const).map(([name, label, placeholder]) => (
          <IntegerSetting propertyKey={name} key={name} label={t(label)} value={numberSetting(question[name])} placeholder={t(placeholder)} min={0}
            onChange={(value) => onChange({ ...question, [name]: value }, true)} />
        ))}
      </details>
    </fieldset>
  );
}

const columnCounts = [1, 2, 3, 4, 5];

export function MultipleTextSettings({ question, references, showValidators, onChange, onAdd, onRemove }: {
  question: MultipleTextQuestion;
  references: SurveyReferenceOptions;
  showValidators: boolean;
  onChange: (question: MultipleTextQuestion, fromInput?: boolean) => void;
  onAdd: () => void;
  onRemove: (item: TextItem, restoreFocus: () => void) => void;
}) {
  const { t } = useEditorLocalization();
  const addButton = useRef<HTMLButtonElement>(null);
  const items = question.items ?? [];
  const columns = question.colCount ?? 1;

  function updateItem(item: TextItem, changes: Partial<TextItem>, fromInput = false) {
    onChange({ ...question, items: items.map((current) => current === item ? { ...item, ...changes } : current) }, fromInput);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend data-fq-group="items">{t('Zones de texte')}</legend>
      <label data-fq-property="colCount">
        {t('Nombre de colonnes')}
        <select value={columns} onChange={(event) => onChange({ ...question, colCount: Number(event.target.value) })}>
          {!columnCounts.includes(columns) && <option value={columns}>{columns} {t('(réglage importé)')}</option>}
          {columnCounts.map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>
      {items.map((item, index) => {
        const inputType = item.inputType ?? 'text';
        return (
          <div className="fq-choice-property" key={item.name}>
            <label data-fq-property="title">
              {t('Libellé de la zone')} {index + 1}
              <input
                value={item.title === undefined ? item.name : getSurveyText(item.title)}
                readOnly={!isEditableText(item.title)}
                onChange={(event) => updateItem(item, { title: event.target.value }, true)}
              />
            </label>
            <label data-fq-property="inputType">
              {t('Type de saisie')} {index + 1}
              <select value={inputType} onChange={(event) => updateItem(item, { inputType: event.target.value })}>
                {!Object.hasOwn(textInputTypes, inputType) && <option value={inputType}>{inputType} {t('(réglage importé)')}</option>}
                {Object.entries(textInputTypes).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
              </select>
            </label>
            <label data-fq-property="placeholder">
              {t('Texte indicatif de la zone')} {index + 1}
              <input
                value={getSurveyText(item.placeholder ?? item.placeHolder)}
                readOnly={!isEditableText(item.placeholder ?? item.placeHolder)}
                onChange={(event) => updateItem(item, {
                  placeholder: event.target.value, placeHolder: item.placeHolder === undefined ? undefined : event.target.value,
                }, true)}
              />
            </label>
            <label data-fq-property="isRequired" className="fq-required-checkbox">
              <input
                type="checkbox"
                checked={item.isRequired ?? false}
                onChange={(event) => updateItem(item, { isRequired: event.target.checked })}
              />
              {t('Zone')} {index + 1} {t('obligatoire')}
            </label>
            <IntegerSetting propertyKey="maxLength" label={t('Longueur maximale de la zone {0}', index + 1)} min={0} placeholder={t('Hériter du formulaire')}
              value={numberSetting(item.maxLength)} onChange={(maxLength) => updateItem(item, { maxLength }, true)} />
            {showValidators && <>
              <label data-fq-property="requiredErrorText">
                {t('Message obligatoire de la zone')} {index + 1}
                <input value={getSurveyText(item.requiredErrorText)} readOnly={!isEditableText(item.requiredErrorText)}
                  onChange={(event) => updateItem(item, { requiredErrorText: event.target.value || undefined }, true)} />
              </label>
              <ValidatorSettings value={item.validators} questionType="text" legend={t('Validations de la zone {0}', index + 1)}
                references={references} onChange={(validators) => updateItem(item, { validators })} />
            </>}
            <div className="fq-choice-actions">
              <small>{t('Nom technique')} <code>{item.name}</code></small>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                aria-label={t('Supprimer la zone {0}', index + 1)}
                onClick={() => onRemove(item, () => addButton.current?.focus())}
              >
                {t('Supprimer')}
              </button>
            </div>
          </div>
        );
      })}
      <button className="fq-editor-button" type="button" ref={addButton} onClick={onAdd}>
        {t('Ajouter une zone de texte')}
      </button>
    </fieldset>
  );
}
