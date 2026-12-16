import { useId, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { getChoiceText, getChoiceValue, getSurveyText, isChoiceQuestion, isDisplayElement, isNumericInput } from './question-types.js';
import type { Question } from './question-types.js';
import { parseSurveyJson } from './survey-document.js';

export function supportsQuizAnswer(question: Question) {
  return !isDisplayElement(question) && !['expression', 'file', 'signaturepad'].includes(question.type);
}

export function QuizAnswerSettings({ question, onChange }: {
  question: Question;
  onChange: (answer: unknown, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
  const answer = question.correctAnswer;
  const choices = getQuizChoices(question);

  const multiple = question.type === 'checkbox' || question.type === 'tagbox'
    || question.type === 'imagepicker' && question.multiSelect === true;
  const values = choices.map(({ value }) => value);
  const selected = Array.isArray(answer) ? answer : [answer];
  const canSelect = choices.length > 0 && (answer === undefined
    || Array.isArray(answer) === multiple && selected.every((value) => values.includes(value)));
  const canType = (question.type === 'comment' || question.type === 'text' && !isNumericInput(question.inputType))
    && (answer === undefined || typeof answer === 'string');

  return (
    <fieldset data-fq-property="correctAnswer" className="fq-option-properties">
      <legend>{t('Évaluation')}</legend>
      {canSelect && multiple ? (
        <>
          <p className="fq-editor-hint">{t('Cochez toutes les bonnes réponses.')}</p>
          {choices.map(({ text }, index) => (
            <label data-fq-answer="" className="fq-required-checkbox" key={index}>
              <input type="checkbox" checked={selected.includes(values[index])} onChange={({ currentTarget }) => {
                const next = currentTarget.checked
                  ? values.filter((value) => value === values[index] || selected.includes(value))
                  : selected.filter((value) => value !== values[index]);
                onChange(next.length ? next : undefined);
              }} />
              {text}
            </label>
          ))}
        </>
      ) : canSelect ? (
        <label>
          {t('Bonne réponse')}
          <select value={answer === undefined ? '' : values.indexOf(answer)} onChange={({ currentTarget }) => {
            onChange(currentTarget.value === '' ? undefined : values[Number(currentTarget.value)]);
          }}>
            <option value="">{t('Question sans score')}</option>
            {choices.map(({ text }, index) => <option key={index} value={index}>{text}</option>)}
          </select>
        </label>
      ) : canType ? (
        <label>
          {t('Bonne réponse')}
          <input value={answer ?? ''} onChange={({ currentTarget }) => onChange(currentTarget.value || undefined, true)} />
        </label>
      ) : (
        <JsonAnswerSetting key={JSON.stringify(answer)} answer={answer} onChange={onChange} />
      )}
    </fieldset>
  );
}

function getQuizChoices(question: Question): { value: unknown; text: string }[] {
  if (question.type === 'boolean') {
    return [
      { value: question.valueTrue ?? true, text: getSurveyText(question.labelTrue) || 'Oui' },
      { value: question.valueFalse ?? false, text: getSurveyText(question.labelFalse) || 'Non' },
    ];
  }
  if (!isChoiceQuestion(question) || question.type === 'ranking' || question.choicesByUrl || question.choicesFromQuestion) {
    return [];
  }
  return (question.choices ?? []).map((choice) => ({ value: getChoiceValue(choice), text: getChoiceText(choice) }));
}

function JsonAnswerSetting({ answer, onChange }: {
  answer: unknown;
  onChange: (answer: unknown) => void;
}) {
  const { t } = useEditorLocalization();
  const id = useId();
  const original = answer === undefined ? '' : JSON.stringify(answer, null, 2);
  const [input, setInput] = useState(original);
  const [error, setError] = useState('');

  function apply() {
    try {
      const value = input.trim() ? parseSurveyJson(input) : undefined;
      if (value !== undefined && !isFiniteJson(value)) {
        setError('La réponse doit contenir des nombres finis.');
        return;
      }
      onChange(value);
      setInput(value === undefined ? '' : JSON.stringify(value, null, 2));
      setError('');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'JSON invalide.');
    }
  }

  return (
    <>
      <label>
        {t('Bonne réponse (JSON)')}
        <textarea rows={3} value={input} aria-invalid={Boolean(error)} aria-describedby={id} spellCheck={false}
          onChange={({ currentTarget }) => { setInput(currentTarget.value); setError(''); }} />
      </label>
      <p id={id} className={error ? 'fq-field-error' : 'fq-editor-hint'} role={error ? 'alert' : undefined}>
        {error || t('Utilisez la valeur technique de la réponse. Laissez vide pour retirer la question du score.')}
      </p>
      <button className="fq-editor-button" type="button" onClick={apply} disabled={input === original}>{t('Appliquer la bonne réponse')}</button>
    </>
  );
}

function isFiniteJson(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (value !== null && typeof value === 'object') return Object.values(value).every(isFiniteJson);
  return true;
}
