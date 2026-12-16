import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { FileSettings, SignatureSettings } from './attachment-settings.js';
import type { FormesquisseEditorProperty } from './editor-configuration.js';
import { ImagePickerSettings, MultipleTextSettings, RankingSettings, RatingSettings } from './enriched-question-settings.js';
import { InputSettings } from './input-settings.js';
import { elementLayoutProperties } from './layout-settings.js';
import { canReferenceName } from './question-conditions.js';
import { CommentSettings, RangeSettings } from './question-settings.js';
import {
  titleEditor, getPreservedQuestionProperties, getSurveyText, hasRequiredCondition, isDisplayElement, isEditableText, isNumericInput, isRangeQuestion,
} from './question-types.js';
import type { Question, TextItem } from './question-types.js';
import { QuizAnswerSettings, supportsQuizAnswer } from './quiz-answer-settings.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

export function QuestionProperties({
  question, references, showProperty, isNameUsed, requiresRenameConfirmation, onChange, onRename,
  choiceSettings, onAddTextItem, onRemoveTextItem, customPropertyNames, children,
}: {
  question: Question;
  references: SurveyReferenceOptions;
  showProperty: (property: FormesquisseEditorProperty) => boolean;
  isNameUsed: (name: string) => boolean;
  requiresRenameConfirmation: boolean;
  onChange: (question: Question, fromInput?: boolean) => void;
  onRename: (name: string, onFinish: (confirmed: boolean) => void) => void;
  choiceSettings?: ReactNode;
  onAddTextItem: () => void;
  onRemoveTextItem: (item: TextItem, restoreFocus: () => void) => void;
  customPropertyNames: ReadonlySet<string>;
  children?: ReactNode;
}) {
  const { t } = useEditorLocalization();
  const nameErrorId = useId();
  const requiredHintId = useId();
  const nameField = useRef<HTMLInputElement>(null);
  const [nameInput, setNameInput] = useState(question.name);
  const nameError = getNameError(nameInput);
  const renamePending = requiresRenameConfirmation && nameInput.trim() !== question.name;
  const conditionalRequirement = hasRequiredCondition(question);
  const layoutProperties = showProperty('layout') ? elementLayoutProperties(question) : [];
  const editQuizAnswer = showProperty('typeSettings') && supportsQuizAnswer(question);

  function updateInput(question: Question) {
    onChange(question, true);
  }

  function getNameError(value: string) {
    const name = value.trim();

    if (!name) return 'Saisissez un nom technique.';
    if (isNameUsed(name)) return 'Ce nom technique est déjà utilisé.';
    if (requiresRenameConfirmation && name !== question.name && !canReferenceName(name)) {
      return 'Ce nom technique est incompatible avec les conditions SurveyJS.';
    }
  }

  function changeName(value: string) {
    setNameInput(value);

    if (!requiresRenameConfirmation && !getNameError(value)) {
      updateInput({ ...question, name: value.trim() });
    }
  }

  function confirmName() {
    if (!renamePending || nameError) return;

    const name = nameInput.trim();
    onRename(name, (confirmed) => {
      setNameInput(confirmed ? name : question.name);
      nameField.current?.focus();
    });
  }

  const editTitle = titleEditor(question.title);
  return (
    <div className="fq-editor-fields">
      {showProperty('title') && question.type !== 'html' && question.type !== 'image' && <SurveyReferenceField propertyKey="title"
        label={t('Libellé')} value={getSurveyText(question.title)} readOnly={!editTitle} references={references}
        onChange={(title, fromInput) => editTitle && onChange({ ...question, title: editTitle(title) }, fromInput)}
      />}
      {showProperty('description') && question.type !== 'html' && question.type !== 'image' && <SurveyReferenceField propertyKey="description"
        label={t('Texte d’aide')} rows={2} value={getSurveyText(question.description)} readOnly={!isEditableText(question.description)} references={references}
        onChange={(description, fromInput) => onChange({ ...question, description }, fromInput)}
      />}
      {showProperty('name') && <div data-fq-property="name" className="fq-name-property">
        <label>
          {t('Nom technique')}
          <input
            ref={nameField}
            value={nameInput}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            onChange={(event) => changeName(event.target.value)}
            onBlur={() => !renamePending && !nameError && setNameInput(question.name)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && renamePending) {
                event.preventDefault();
                confirmName();
              }
            }}
          />
        </label>
        {nameError && <p className="fq-field-error" id={nameErrorId} role="status">{t(nameError)}</p>}
        {renamePending && !nameError && (
          <button className="fq-editor-button" type="button" onClick={confirmName}>
            {t('Vérifier le renommage')}
          </button>
        )}
      </div>}
      {showProperty('isRequired') && !isDisplayElement(question) && question.type !== 'expression' && (
        <div data-fq-property="isRequired">
          <label className="fq-required-checkbox">
            <input
              type="checkbox"
              checked={!conditionalRequirement && Boolean(question.isRequired)}
              disabled={conditionalRequirement}
              aria-describedby={conditionalRequirement ? requiredHintId : undefined}
              onChange={(event) => onChange({ ...question, isRequired: event.target.checked })}
            />
            {t('Réponse obligatoire')}
          </label>
          {conditionalRequirement && (
            <small id={requiredHintId} className="fq-editor-hint">{t('L’obligation dépend d’une condition du formulaire.')}</small>
          )}
        </div>
      )}
      {showProperty('typeSettings') && (
        <>
          {question.type === 'comment' && <CommentSettings question={question} onChange={updateInput} />}
          {(question.type === 'text' || question.type === 'comment') && (
            <InputSettings question={question} references={references} onChange={onChange} />
          )}
          {isRangeQuestion(question) && !isNumericInput(question.inputType) && (
            <RangeSettings key={question.inputType} question={question} references={references} onChange={onChange} />
          )}
          {question.type === 'rating' && <RatingSettings question={question} onChange={onChange} />}
          {question.type === 'ranking' && <RankingSettings question={question} onChange={onChange} />}
          {question.type === 'imagepicker' && <ImagePickerSettings question={question} onChange={onChange} />}
          {question.type === 'multipletext' && (
            <MultipleTextSettings question={question} references={references} showValidators={showProperty('validators')}
              onChange={onChange} onAdd={onAddTextItem} onRemove={onRemoveTextItem} />
          )}
          {question.type === 'file' && <FileSettings question={question} onChange={onChange} />}
          {question.type === 'signaturepad' && <SignatureSettings question={question} onChange={onChange} />}
          {choiceSettings}
          {editQuizAnswer && <QuizAnswerSettings question={question} onChange={(answer, fromInput) => {
            const next = { ...question };
            if (answer === undefined) delete next.correctAnswer;
            else next.correctAnswer = answer;
            onChange(next, fromInput);
          }} />}
          {children}
        </>
      )}
      <PreservedProperties names={getPreservedQuestionProperties(question).filter((key) =>
        !customPropertyNames.has(key) && !layoutProperties.includes(key) && !(editQuizAnswer && key === 'correctAnswer'))} />
    </div>
  );
}

export function PreservedProperties({ names }: { names: string[] }) {
  const { t } = useEditorLocalization();
  return names.length > 0 && (
    <p className="fq-editor-hint fq-preserved-properties">
      {t('Propriétés conservées dans le JSON')} <code>{names.join(', ')}</code>
    </p>
  );
}
