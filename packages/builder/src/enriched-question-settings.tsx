import { useId, useRef, useState } from 'react';
import { settings } from 'survey-core';
import { canEditRatingScale, getSurveyText, isEditableText, ratingFormats } from './question-types.js';
import type { ImagePickerQuestion, MultipleTextQuestion, RankingQuestion, RatingQuestion, TextItem } from './question-types.js';

const scaleFields = [
  { name: 'rateMin', label: 'Note minimale', fallback: 1 },
  { name: 'rateMax', label: 'Note maximale', fallback: 5 },
  { name: 'rateStep', label: 'Pas de notation', fallback: 1 },
] as const;
type ScaleField = (typeof scaleFields)[number]['name'];
type RatingFormat = keyof typeof ratingFormats;

function scaleError(minimum: number, maximum: number, step: number, format: RatingFormat) {
  if (![minimum, maximum, step].every(Number.isFinite) || step < 0.1) {
    return 'Saisissez des nombres valides et un pas supérieur ou égal à 0,1.';
  }
  const intervals = (maximum - minimum) / step;
  if (intervals < 1 - 1e-9) return 'L’échelle doit contenir au moins deux notes.';
  const limit = Math.min(format === 'smileys' ? 10 : Infinity, settings.ratingMaximumRateValueCount);
  if (Math.floor(intervals + 1e-9) + 1 > limit) return `L’échelle peut contenir jusqu’à ${limit} notes avec ce format.`;
}

export function RatingSettings({ question, onChange }: {
  question: RatingQuestion;
  onChange: (question: RatingQuestion, fromInput?: boolean) => void;
}) {
  const errorId = useId();
  const inputs = useRef<Partial<Record<ScaleField, HTMLInputElement | null>>>({});
  const [error, setError] = useState<{ field: ScaleField | 'rateType'; message: string }>();
  const editableScale = canEditRatingScale(question);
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
    const message = editableScale && scaleError(question.rateMin ?? 1, question.rateMax ?? 5, question.rateStep ?? 1, rateType);
    setError(message ? { field: 'rateType', message } : undefined);
    if (!message) onChange({ ...question, rateType });
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>Échelle de notation</legend>
      <label>
        Format de notation
        <select
          value={format}
          disabled={importedFormat !== undefined}
          aria-invalid={error?.field === 'rateType' || undefined}
          aria-describedby={error?.field === 'rateType' ? errorId : undefined}
          onChange={(event) => updateFormat(event.target.value as RatingFormat)}
        >
          {Object.entries(ratingFormats).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {editableScale && scaleFields.map(({ name, label, fallback }) => (
        <label key={name}>
          {label}
          <input
            ref={(input) => { inputs.current[name] = input; }}
            type="number"
            step="any"
            defaultValue={question[name]}
            placeholder={String(fallback)}
            aria-invalid={error?.field === name || undefined}
            aria-describedby={error?.field === name ? errorId : undefined}
            onChange={() => updateScale(name)}
          />
        </label>
      ))}
      {error && <p className="fq-field-error" id={errorId} role="status">{error.message}</p>}
      {([
        ['minRateDescription', 'mininumRateDescription', 'Libellé de la première note'],
        ['maxRateDescription', 'maximumRateDescription', 'Libellé de la dernière note'],
      ] as const).map(([name, alias, label]) => (
        <label key={name}>
          {label}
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
  onChange: (question: RankingQuestion) => void;
}) {
  return (
    <fieldset className="fq-option-properties">
      <legend>Mode de classement</legend>
      <label className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.selectToRankEnabled ?? false}
          onChange={(event) => onChange({ ...question, selectToRankEnabled: event.target.checked })}
        />
        Autoriser un classement partiel
      </label>
      {question.selectToRankEnabled && (
        <label>
          Disposition des listes
          <select
            value={question.selectToRankAreasLayout ?? 'horizontal'}
            onChange={(event) => onChange({
              ...question, selectToRankAreasLayout: event.target.value as RankingQuestion['selectToRankAreasLayout'],
            })}
          >
            <option value="horizontal">Côte à côte</option>
            <option value="vertical">L’une sous l’autre</option>
          </select>
        </label>
      )}
    </fieldset>
  );
}

export function ImagePickerSettings({ question, onChange }: {
  question: ImagePickerQuestion;
  onChange: (question: ImagePickerQuestion) => void;
}) {
  return (
    <fieldset className="fq-option-properties">
      <legend>Affichage des images</legend>
      <label className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.multiSelect ?? false}
          onChange={(event) => onChange({ ...question, multiSelect: event.target.checked })}
        />
        Autoriser plusieurs images
      </label>
      <label className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.showLabel ?? false}
          onChange={(event) => onChange({ ...question, showLabel: event.target.checked })}
        />
        Afficher les libellés
      </label>
      <label>
        Ajustement des images
        <select
          value={question.imageFit ?? 'contain'}
          onChange={(event) => onChange({ ...question, imageFit: event.target.value as ImagePickerQuestion['imageFit'] })}
        >
          <option value="contain">Image entière</option>
          <option value="cover">Recadrer</option>
          <option value="fill">Étirer</option>
          <option value="none">Taille d’origine</option>
        </select>
      </label>
    </fieldset>
  );
}

const inputTypes = {
  text: 'Texte',
  email: 'Courriel',
  tel: 'Téléphone',
  number: 'Nombre',
  date: 'Date',
  url: 'Adresse web',
};
const columnCounts = [1, 2, 3, 4, 5];

export function MultipleTextSettings({ question, onChange, onAdd, onRemove }: {
  question: MultipleTextQuestion;
  onChange: (question: MultipleTextQuestion, fromInput?: boolean) => void;
  onAdd: () => void;
  onRemove: (item: TextItem, restoreFocus: () => void) => void;
}) {
  const addButton = useRef<HTMLButtonElement>(null);
  const items = question.items ?? [];
  const columns = question.colCount ?? 1;

  function updateItem(item: TextItem, changes: Partial<TextItem>, fromInput = false) {
    onChange({ ...question, items: items.map((current) => current === item ? { ...item, ...changes } : current) }, fromInput);
  }

  return (
    <fieldset className="fq-option-properties">
      <legend>Zones de texte</legend>
      <label>
        Nombre de colonnes
        <select value={columns} onChange={(event) => onChange({ ...question, colCount: Number(event.target.value) })}>
          {!columnCounts.includes(columns) && <option value={columns}>{columns} (réglage importé)</option>}
          {columnCounts.map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>
      {items.map((item, index) => {
        const inputType = item.inputType ?? 'text';
        return (
          <div className="fq-choice-property" key={item.name}>
            <label>
              Libellé de la zone {index + 1}
              <input
                value={item.title === undefined ? item.name : getSurveyText(item.title)}
                readOnly={!isEditableText(item.title)}
                onChange={(event) => updateItem(item, { title: event.target.value }, true)}
              />
            </label>
            <label>
              Type de saisie {index + 1}
              <select value={inputType} onChange={(event) => updateItem(item, { inputType: event.target.value })}>
                {!Object.hasOwn(inputTypes, inputType) && <option value={inputType}>{inputType} (réglage importé)</option>}
                {Object.entries(inputTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>
              Texte indicatif de la zone {index + 1}
              <input
                value={getSurveyText(item.placeholder)}
                readOnly={!isEditableText(item.placeholder)}
                onChange={(event) => updateItem(item, { placeholder: event.target.value }, true)}
              />
            </label>
            <label className="fq-required-checkbox">
              <input
                type="checkbox"
                checked={item.isRequired ?? false}
                onChange={(event) => updateItem(item, { isRequired: event.target.checked })}
              />
              Zone {index + 1} obligatoire
            </label>
            <div className="fq-choice-actions">
              <small>Nom technique <code>{item.name}</code></small>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                aria-label={`Supprimer la zone ${index + 1}`}
                onClick={() => onRemove(item, () => addButton.current?.focus())}
              >
                Supprimer
              </button>
            </div>
          </div>
        );
      })}
      <button className="fq-editor-button" type="button" ref={addButton} onClick={onAdd}>
        Ajouter une zone de texte
      </button>
    </fieldset>
  );
}
