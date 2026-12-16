import { useEditorLocalization } from './editor-localization.js';
import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

export interface SurveyReferenceOptions {
  answers: { name: string; title: string }[];
  calculations: string[];
  result?: { name: string; title: string }[];
}

export function SurveyReferenceField({ propertyKey,
  label, value, onChange, references, rows, readOnly, inputRef, onEnter, describedBy, invalid, placeholder,
}: {
  propertyKey?: string;
  label: string;
  value: string;
  onChange: (value: string, fromInput: boolean) => void;
  references: SurveyReferenceOptions;
  rows?: number;
  readOnly?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onEnter?: () => void;
  describedBy?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  const { t } = useEditorLocalization();
  const ownInput = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownInput;
  const textarea = useRef<HTMLTextAreaElement>(null);
  const nextCaret = useRef<number>(null);

  useLayoutEffect(() => {
    if (nextCaret.current === null) return;
    (input.current ?? textarea.current)?.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  }, [input, value]);

  function insert(name: string) {
    const field = input.current ?? textarea.current;
    if (!field || !name) return;
    const start = field.selectionStart ?? value.length;
    const end = field.selectionEnd ?? start;
    const reference = `{${name}}`;
    const next = value.slice(0, start) + reference + value.slice(end);
    const caret = start + reference.length;
    field.focus();
    if (next === value) {
      field.setSelectionRange(caret, caret);
      return;
    }
    nextCaret.current = caret;
    onChange(next, false);
  }

  return (
    <div data-fq-property={propertyKey} className="fq-reference-field">
      <label>
        {label}
        {rows ? (
          <textarea
            ref={textarea} rows={rows} value={value} readOnly={readOnly} placeholder={placeholder}
            aria-invalid={invalid} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value, true)}
          />
        ) : (
          <input
            ref={input} value={value} readOnly={readOnly}
            onChange={(event) => onChange(event.target.value, true)}
            onKeyDown={onEnter && ((event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              onEnter();
            })}
          />
        )}
      </label>
      {!readOnly && (references.answers.length > 0 || references.calculations.length > 0 || Boolean(references.result?.length)) && (
        <select
          className="fq-reference-picker"
          aria-label={t('Insérer une référence · {0}', label)}
          value=""
          onChange={(event) => insert(event.target.value)}
        >
          <option value="">{t('Insérer une référence')}</option>
          {Boolean(references.result?.length) && (
            <optgroup label={t('Résultat du quiz')}>
              {references.result?.map(({ name, title }) => <option key={name} value={name}>{t(title)} · {`{${name}}`}</option>)}
            </optgroup>
          )}
          {references.answers.length > 0 && (
            <optgroup label={t('Réponses')}>
              {references.answers.map(({ name, title }) => <option key={name} value={name}>{title} · {`{${name}}`}</option>)}
            </optgroup>
          )}
          {references.calculations.length > 0 && (
            <optgroup label={t('Valeurs calculées')}>
              {references.calculations.map((name) => <option key={name} value={name}>{`{${name}}`}</option>)}
            </optgroup>
          )}
        </select>
      )}
    </div>
  );
}
