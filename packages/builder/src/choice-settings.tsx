import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { InputExpressionSetting } from './input-expression-setting.js';
import { getChoiceText, getChoiceValue, getSurveyText, isEditableText, isSurveyObject } from './question-types.js';
import type { Choice, ChoiceQuestion, ChoiceValue } from './question-types.js';
import { SelectSetting } from './question-settings.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

const orders = { none: 'Ordre de saisie', asc: 'Alphabétique croissant', desc: 'Alphabétique décroissant', random: 'Aléatoire' };
export const choiceSourceModes = { all: 'Tous les choix', selected: 'Choix sélectionnés', unselected: 'Choix non sélectionnés' };
const specialChoices = [
  ['showOtherItem', 'otherText', 'Autre'],
  ['showNoneItem', 'noneText', 'Aucune de ces réponses'],
  ['showRefuseItem', 'refuseText', 'Refus de répondre'],
  ['showDontKnowItem', 'dontKnowText', 'Je ne sais pas'],
] as const;
const selectAll = ['showSelectAllItem', 'selectAllText', 'Tout sélectionner'] as const;
const apiFields = [
  ['url', 'URL de l’API'],
  ['path', 'Chemin du tableau'],
  ['valueName', 'Champ de la valeur'],
  ['titleName', 'Champ du libellé'],
  ['imageLinkName', 'Champ de l’adresse de l’image'],
] as const;

export interface ChoiceSource {
  name: string;
  title: string;
}

type ChoiceSettingsProps = {
  question: ChoiceQuestion;
  sources: ChoiceSource[];
  references: SurveyReferenceOptions;
  onChange: (question: ChoiceQuestion, fromInput?: boolean) => void;
  onAddChoice: () => void;
  onRemoveChoice: (choice: Choice, restoreFocus: () => void) => void;
  onChangeValue: (choice: Choice, value: ChoiceValue, finish: (confirmed: boolean) => void) => void;
};

export function ChoiceSettings({ question, sources, references, onChange, onAddChoice, onRemoveChoice, onChangeValue }: ChoiceSettingsProps) {
  const { t } = useEditorLocalization();
  const linkedQuestion = typeof question.choicesFromQuestion === 'string' ? question.choicesFromQuestion : '';
  const remote = isSurveyObject(question.choicesByUrl) ? question.choicesByUrl : {};
  const hasRemote = Boolean(question.choicesByUrl);
  const source = linkedQuestion ? 'question:' + linkedQuestion : hasRemote ? 'api' : 'local';
  const special = (question.type === 'checkbox' || question.type === 'tagbox') ? [...specialChoices, selectAll] : specialChoices;

  function changeSource(value: string) {
    const next = { ...question };
    if (value === 'api') {
      next.choicesByUrl = remote;
      delete next.choicesFromQuestion;
    } else {
      if (value === 'local') delete next.choicesFromQuestion;
      else next.choicesFromQuestion = value.slice('question:'.length);
      delete next.choicesByUrl;
    }
    onChange(next);
  }

  function changeRemote(key: string, value: string | boolean) {
    const next = { ...remote };
    if (value === '') delete next[key];
    else next[key] = value;
    onChange({ ...question, choicesByUrl: next }, typeof value === 'string');
  }

  return (
    <>
      <fieldset className="fq-option-properties">
        <legend>{t('Source des options')}</legend>
        <label data-fq-property="choicesFromQuestion choicesByUrl">
          {t('Source des choix')}
          <select value={source} onChange={(event) => changeSource(event.target.value)}>
            <option value="local">{t('Options de cette question')}</option>
            <option value="api">{t('API distante')}</option>
            <optgroup label={t('Reprendre les options d’une question')}>
              {sources.map(({ name, title }) => <option key={name} value={'question:' + name}>{title} ({name})</option>)}
              {linkedQuestion && !sources.some(({ name }) => name === linkedQuestion) && (
                <option value={source} disabled>{linkedQuestion} {t('(source importée)')}</option>
              )}
            </optgroup>
          </select>
        </label>
        {linkedQuestion && <SelectSetting propertyKey="choicesFromQuestionMode" label={t('Choix à reprendre')} value={question.choicesFromQuestionMode ?? 'all'}
          options={choiceSourceModes} onChange={(choicesFromQuestionMode) => onChange({ ...question, choicesFromQuestionMode })} />}
        {!linkedQuestion && hasRemote && (
          <>
            {apiFields.filter(([key]) => key !== 'imageLinkName' || question.type === 'imagepicker').map(([key, label]) => (
              <label data-fq-property={key} key={key}>
                {t(label)}
                <input value={getSurveyText(remote[key])} readOnly={!isEditableText(remote[key])}
                  placeholder={key === 'url' ? '/api/salles-test' : undefined}
                  spellCheck={false}
                  onChange={(event) => changeRemote(key, event.target.value)}
                  onBlur={(event) => {
                    const value = event.currentTarget.value;
                    if (isEditableText(remote[key]) && value !== value.trim()) changeRemote(key, value.trim());
                  }}
                />
              </label>
            ))}
            <label data-fq-property="allowEmptyResponse" className="fq-required-checkbox">
              <input type="checkbox" checked={remote.allowEmptyResponse === true}
                onChange={(event) => changeRemote('allowEmptyResponse', event.target.checked)} />
              {t('Accepter une liste vide')}
            </label>
          </>
        )}
      </fieldset>

      {!linkedQuestion && (
        <fieldset className="fq-option-properties">
          <legend>{t('Tri et filtres')}</legend>
          <SelectSetting propertyKey="choicesOrder" label={t('Ordre des choix')} value={question.choicesOrder ?? 'none'} options={orders}
            onChange={(choicesOrder) => onChange({ ...question, choicesOrder })} />
          <InputExpressionSetting propertyKey="choicesVisibleIf" label={t('Afficher les choix si')} value={question.choicesVisibleIf} references={references}
            onChange={(choicesVisibleIf) => onChange({ ...question, choicesVisibleIf })} />
          <InputExpressionSetting propertyKey="choicesEnableIf" label={t('Activer les choix si')} value={question.choicesEnableIf} references={references}
            onChange={(choicesEnableIf) => onChange({ ...question, choicesEnableIf })} />
        </fieldset>
      )}

      {!linkedQuestion && !hasRemote && (
        <LocalChoices question={question} references={references} onChange={onChange}
          onAddChoice={onAddChoice} onRemoveChoice={onRemoveChoice} onChangeValue={onChangeValue} />
      )}

      <fieldset className="fq-option-properties">
        <legend>{t('Options spéciales')}</legend>
        {special.map(([flag, text, label]) => (
          <div className="fq-editor-fields" key={flag}>
            <label data-fq-property={flag} className="fq-required-checkbox">
              <input type="checkbox" checked={question[flag] === true}
                onChange={(event) => onChange({ ...question, [flag]: event.target.checked })} />
              {t(label)}
            </label>
            {question[flag] === true && (
              <label data-fq-property={text}>
                {t('Libellé ·')} {t(label)}
                <input value={getSurveyText(question[text])} readOnly={!isEditableText(question[text])}
                  placeholder={t(label)} onChange={(event) => onChange({ ...question, [text]: event.target.value || undefined }, true)} />
              </label>
            )}
          </div>
        ))}
      </fieldset>
    </>
  );
}

function LocalChoices({ question, references, onChange, onAddChoice, onRemoveChoice, onChangeValue }: Omit<ChoiceSettingsProps, 'sources'>) {
  const { t } = useEditorLocalization();
  const addButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLFieldSetElement>(null);
  const valueToFocus = useRef<ChoiceValue>(undefined);
  const initialLabel = useRef('');
  const choices = question.choices ?? [];
  const imagePicker = question.type === 'imagepicker';

  useLayoutEffect(() => {
    const index = choices.findIndex((choice) => getChoiceValue(choice) === valueToFocus.current);
    if (index === -1) return;
    const input = list.current?.querySelectorAll<HTMLInputElement>('input[data-choice-value]')[index];
    const details = input?.closest('details');
    if (details) details.open = true;
    input?.focus();
    valueToFocus.current = undefined;
  });

  function updateChoice(choice: Choice, property: 'text' | 'imageLink' | 'visibleIf' | 'enableIf', value?: string) {
    const definition = typeof choice === 'object' ? choice : { value: choice };
    const previous = typeof choice === 'object' ? choice[property] : undefined;
    if (value === (property === 'text' && typeof previous !== 'string' ? getChoiceText(choice) : previous)) return;
    const next: Choice = { ...definition, [property]: value };
    if (value === undefined) delete next[property];
    onChange({ ...question, choices: choices.map((current) => current === choice ? next : current) },
      property === 'text' || property === 'imageLink');
  }

  return (
    <fieldset className="fq-option-properties" ref={list}>
      <legend data-fq-group="choices">{t('Options')}</legend>
      {choices.length === 0 && <small className="fq-editor-hint">{t('Ajoutez une option pour permettre la saisie.')}</small>}
      {choices.map((choice, index) => {
        const imageLink = typeof choice === 'object' ? choice.imageLink : undefined;
        const imageAddress = getSurveyText(imageLink);
        return (
          <div className="fq-choice-property" key={JSON.stringify(getChoiceValue(choice))}>
            <label data-fq-property="text">
              {imagePicker ? t('Libellé de l’image {0}', index + 1) : t('Option {0}', index + 1)}
              <input
                value={typeof choice === 'object' && typeof choice.text === 'string' ? choice.text : getChoiceText(choice)}
                readOnly={typeof choice === 'object' && !isEditableText(choice.text)}
                onFocus={(event) => { initialLabel.current = event.currentTarget.value; }}
                onChange={(event) => updateChoice(choice, 'text', event.target.value)}
                onBlur={(event) => {
                  if (event.currentTarget.value !== initialLabel.current) {
                    updateChoice(choice, 'text', event.currentTarget.value.trim());
                  }
                }}
              />
            </label>
            {imagePicker && (
              <label data-fq-property="imageLink">
                {t('Adresse de l’image')} {index + 1}
                <input
                  inputMode="url"
                  spellCheck={false}
                  defaultValue={imageAddress}
                  readOnly={!isEditableText(imageLink)}
                  onBlur={({ currentTarget: input }) => {
                    if (input.value === imageAddress) return;
                    input.value = input.value.trim();
                    updateChoice(choice, 'imageLink', input.value);
                  }}
                />
              </label>
            )}
            <details>
              <summary>{t('Réglages de l’option')} {index + 1}</summary>
              <div className="fq-editor-fields">
                <ChoiceValueSetting index={index} choice={choice} choices={choices}
                  onApply={(value, restoreFocus) => onChangeValue(choice, value, (confirmed) => {
                    if (confirmed) valueToFocus.current = value;
                    else restoreFocus();
                  })} />
                <InputExpressionSetting propertyKey="visibleIf" label={t('Afficher l’option {0} si', index + 1)}
                  value={typeof choice === 'object' ? choice.visibleIf : undefined} references={references}
                  onChange={(value) => updateChoice(choice, 'visibleIf', value)} />
                <InputExpressionSetting propertyKey="enableIf" label={t('Activer l’option {0} si', index + 1)}
                  value={typeof choice === 'object' ? choice.enableIf : undefined} references={references}
                  onChange={(value) => updateChoice(choice, 'enableIf', value)} />
              </div>
            </details>
            <div className="fq-choice-actions">
              <small>{t('Valeur')} <code>{String(getChoiceValue(choice))}</code></small>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                aria-label={t('Supprimer l’option {0}', index + 1)}
                onClick={() => onRemoveChoice(choice, () => addButton.current?.focus())}
              >
                {t('Supprimer')}
              </button>
            </div>
          </div>
        );
      })}
      <button className="fq-editor-button" type="button" ref={addButton} onClick={onAddChoice}>
        {t('Ajouter une option')}
      </button>
    </fieldset>
  );
}

const valueTypes = { string: 'Texte', number: 'Nombre', boolean: 'Booléen' };

function ChoiceValueSetting({ index, choice, choices, onApply }: {
  index: number;
  choice: Choice;
  choices: Choice[];
  onApply: (value: ChoiceValue, restoreFocus: () => void) => void;
}) {
  const { t } = useEditorLocalization();
  const initial = getChoiceValue(choice);
  const [type, setType] = useState<string>(typeof initial);
  const [input, setInput] = useState(String(initial));
  const field = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const text = input.trim();
  const value = type === 'number' ? Number(text) : type === 'boolean' ? text === 'true' : text;
  let error: string | undefined;
  if (!text || type === 'number' && !Number.isFinite(value)) error = 'Saisissez une valeur valide.';
  else if (type === 'boolean' && text !== 'true' && text !== 'false') error = 'Saisissez true ou false.';
  else if (value !== initial && choices.some((other) => other !== choice && String(getChoiceValue(other)) === String(value))) {
    error = 'Cette valeur est déjà utilisée par une autre option.';
  }

  return (
    <div data-fq-property="value" className="fq-editor-fields">
      <SelectSetting label={t('Type de la valeur {0}', index + 1)} value={type} options={valueTypes}
        onChange={setType} />
      <label>
        {t('Valeur technique')} {index + 1}
        <input ref={field} data-choice-value value={input} spellCheck={false}
          aria-invalid={Boolean(error) || undefined} aria-describedby={error ? errorId : undefined}
          onChange={(event) => setInput(event.target.value)} />
      </label>
      {error && <p className="fq-field-error" id={errorId} role="status">{t(error)}</p>}
      <button className="fq-editor-button" type="button" disabled={Boolean(error) || value === initial}
        onClick={() => onApply(value, () => field.current?.focus())}>
        {t('Appliquer la valeur')} {index + 1}
      </button>
    </div>
  );
}
