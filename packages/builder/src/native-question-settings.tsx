import { useId, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { InputExpressionSetting } from './input-expression-setting.js';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { getSurveyText, isEditableText } from './question-types.js';
import type { Question, SurveyObject } from './question-types.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

export function NativeQuestionSettings({ question, references, filterTargets, onChange }: {
  question: Question;
  references: SurveyReferenceOptions;
  filterTargets: { name: string; title: string }[];
  onChange: (changes: SurveyObject, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  function text(property: string, label: string, placeholder?: string) {
    return (
      <label data-fq-property={property}>
        {t(label)}
        <input value={getSurveyText(question[property])} readOnly={!isEditableText(question[property])}
          placeholder={placeholder} onChange={(event) => onChange({ [property]: event.target.value || undefined }, true)} />
      </label>
    );
  }

  function select(property: string, label: string, defaultValue: string, options: Record<string, string>) {
    return <SelectSetting propertyKey={property} label={t(label)} value={question[property] ?? defaultValue} options={options}
      onChange={(value) => onChange({ [property]: value })} />;
  }

  function toggle(property: string, label: string) {
    return (
      <label data-fq-property={property} className="fq-required-checkbox">
        <input type="checkbox" checked={question[property] !== false}
          onChange={(event) => onChange({ [property]: event.target.checked })} />
        {t(label)}
      </label>
    );
  }

  switch (question.type) {
    case 'boolean':
      return (
        <fieldset className="fq-option-properties">
          <legend>{t('Réponse Oui / Non')}</legend>
          {text('labelTrue', 'Libellé pour Oui')}
          {text('labelFalse', 'Libellé pour Non')}
          {select('displayMode', 'Affichage du Oui / Non', 'segmented', {
            segmented: 'Boutons segmentés', radio: 'Boutons radio', checkbox: 'Case à cocher', switch: 'Interrupteur',
          })}
        </fieldset>
      );
    case 'tagbox':
      return (
        <fieldset className="fq-option-properties">
          <legend>{t('Liste multisélection')}</legend>
          {text('placeholder', 'Texte indicatif de la liste')}
          <IntegerSetting propertyKey="maxSelectedChoices" label={t('Nombre maximal de choix')} min={0} placeholder={t('0 (sans limite)')}
            value={typeof question.maxSelectedChoices === 'number' ? question.maxSelectedChoices : undefined}
            onChange={(maxSelectedChoices) => onChange({ maxSelectedChoices }, true)} />
          {toggle('searchEnabled', 'Rechercher dans les options')}
        </fieldset>
      );
    case 'slider':
      return (
        <fieldset className="fq-option-properties">
          <legend>{t('Curseur')}</legend>
          {select('sliderType', 'Mode du curseur', 'single', { single: 'Valeur unique', range: 'Intervalle' })}
          <SliderBounds question={question} onChange={onChange} />
        </fieldset>
      );
    case 'html':
      return (
        <SurveyReferenceField propertyKey="html" label={t('Contenu HTML')} rows={5} value={getSurveyText(question.html)}
          readOnly={!isEditableText(question.html)} references={references}
          onChange={(html, fromInput) => onChange({ html }, fromInput)} />
      );
    case 'image':
      return (
        <fieldset className="fq-option-properties">
          <legend>{t('Image statique')}</legend>
          {text('imageLink', 'Adresse de l’image')}
          {text('altText', 'Texte alternatif')}
          <ImageDimension propertyKey="imageWidth" label={t('Largeur de l’image')} value={question.imageWidth}
            onChange={(imageWidth) => onChange({ imageWidth }, true)} />
          <ImageDimension propertyKey="imageHeight" label={t('Hauteur de l’image')} value={question.imageHeight}
            onChange={(imageHeight) => onChange({ imageHeight }, true)} />
          {select('imageFit', 'Ajustement de l’image', 'contain', {
            contain: 'Contenir', cover: 'Couvrir', fill: 'Remplir', none: 'Taille originale',
          })}
        </fieldset>
      );
    case 'expression':
      return (
        <fieldset className="fq-option-properties">
          <legend>{t('Résultat calculé')}</legend>
          <InputExpressionSetting propertyKey="expression" label={t('Expression du résultat')} value={question.expression}
            references={references} onChange={(expression) => onChange({ expression })} />
          {select('displayStyle', 'Format du résultat', 'none', {
            none: 'Brut', decimal: 'Décimal', currency: 'Devise', percent: 'Pourcentage', date: 'Date',
          })}
          {question.displayStyle === 'currency' && text('currency', 'Code de la devise', 'USD')}
        </fieldset>
      );
    case 'filter': {
      const target = getSurveyText(question.targetQuestion);
      return (
        <fieldset className="fq-option-properties">
          <legend>{t('Filtre d’enregistrements')}</legend>
          <label data-fq-property="targetQuestion">
            {t('Élément à filtrer')}
            <select value={target} onChange={(event) => onChange({ targetQuestion: event.target.value || undefined })}>
              <option value="">{t('Aucun')}</option>
              {target && !filterTargets.some(({ name }) => name === target) && <option value={target}>{target} {t('(cible indisponible)')}</option>}
              {filterTargets.map(({ name, title }) => <option value={name} key={name}>{title} ({name})</option>)}
            </select>
          </label>
          {toggle('showSearchBar', 'Afficher la barre de recherche')}
          {text('searchPlaceholder', 'Texte indicatif de la recherche')}
          <FilterSearchFields value={question.searchFields} onChange={(searchFields) => onChange({ searchFields })} />
        </fieldset>
      );
    }
    default:
      return null;
  }
}

const bounds = [
  { key: 'min', label: 'Minimum du curseur', fallback: 0 },
  { key: 'max', label: 'Maximum du curseur', fallback: 100 },
  { key: 'step', label: 'Pas du curseur', fallback: 1 },
] as const;

function SliderBounds({ question, onChange }: {
  question: Question;
  onChange: (changes: SurveyObject) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const initial = bounds.map(({ key }) => question[key] === undefined ? '' : String(question[key]));
  const [draft, setDraft] = useState(initial);
  const limits = bounds.map(({ fallback }, index) => draft[index].trim() ? Number(draft[index]) : fallback);
  const [min, max, step] = limits;
  const invalid = !limits.every(Number.isFinite) || min >= max || step <= 0 || step > max - min;
  const changed = draft.some((value, index) => value !== initial[index]);

  return (
    <>
      {bounds.map(({ key, label, fallback }, index) => (
        <label data-fq-property={key} key={key}>
          {t(label)}
          <input inputMode="decimal" value={draft[index]} placeholder={String(fallback)}
            aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => setDraft(draft.map((value, position) => position === index ? event.target.value : value))} />
        </label>
      ))}
      {invalid && <p className="fq-field-error" id={errorId} role="status">
        {t('Saisissez un minimum inférieur au maximum et un pas positif qui ne dépasse pas l’écart.')}
      </p>}
      <button className="fq-editor-button" type="button" disabled={!changed || invalid} onClick={() => {
        onChange(Object.fromEntries(bounds.flatMap(({ key }, index) => draft[index] === initial[index]
          ? [] : [[key, draft[index].trim() ? limits[index] : undefined]])));
        setDraft(draft.map((value, index) => value.trim() ? String(limits[index]) : ''));
      }}>{t('Appliquer les bornes du curseur')}</button>
    </>
  );
}

function ImageDimension({ propertyKey, label, value, onChange }: {
  propertyKey?: string;
  label: string;
  value: unknown;
  onChange: (value?: string) => void;
}) {
  const { t } = useEditorLocalization();
  return (
    <label data-fq-property={propertyKey}>
      {label}
      <input value={typeof value === 'number' ? String(value) : getSurveyText(value)} placeholder={t('200 px, 50 %, auto')}
        readOnly={typeof value !== 'number' && !isEditableText(value)}
        onChange={(event) => onChange(event.target.value || undefined)} />
    </label>
  );
}

function FilterSearchFields({ value, onChange }: {
  value: unknown;
  onChange: (value?: string[]) => void;
}) {
  const { t } = useEditorLocalization();
  const editable = value === undefined || Array.isArray(value) && value.every((field) => typeof field === 'string');
  const initial = Array.isArray(value) ? value.join(', ') : '';
  const [draft, setDraft] = useState(initial);

  return (
    <>
      <label data-fq-property="searchFields">
        {t('Champs de recherche (séparés par des virgules)')}
        <input value={draft} placeholder={t('Tous les champs')} readOnly={!editable}
          onChange={(event) => setDraft(event.target.value)} />
      </label>
      <button type="button" className="fq-editor-button" disabled={!editable || draft === initial} onClick={() => {
        const fields = [...new Set(draft.split(',').map((field) => field.trim()).filter(Boolean))];
        onChange(fields.length ? fields : undefined);
        setDraft(fields.join(', '));
      }}>{t('Appliquer les champs de recherche')}</button>
    </>
  );
}
