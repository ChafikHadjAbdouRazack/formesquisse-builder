import { useId, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import type { FormesquisseJsonEditorProps } from './editor-configuration.js';
import { useEditorLocalization } from './editor-localization.js';
import type { SurveyObject } from './question-types.js';
import { SurveyImportError, parseSurveyDocument } from './survey-document.js';
import type { SurveyDraft } from './survey-document.js';

interface JsonEdit {
  document: SurveyObject;
  text: string;
}

function JsonTextarea({ id, value, onChange, readOnly, invalid, describedBy }: FormesquisseJsonEditorProps) {
  return (
    <textarea
      id={id}
      rows={14}
      dir="ltr"
      readOnly={readOnly}
      value={value}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function SurveyJsonEditor({ document, onApply, onExportForCreator, readOnly, canEdit, Editor = JsonTextarea }: {
  document: SurveyObject;
  onApply: (draft: SurveyDraft) => boolean;
  onExportForCreator: () => void;
  readOnly: boolean;
  canEdit: () => boolean;
  Editor?: ComponentType<FormesquisseJsonEditorProps>;
}) {
  const { t } = useEditorLocalization();
  const id = useId();
  const [pendingEdit, setEdit] = useState<JsonEdit>();
  const edit = readOnly ? undefined : pendingEdit;
  const source = useMemo(() => JSON.stringify(document, null, 2), [document]);
  const validation = useMemo(() => {
    if (!edit) return;

    try {
      return { draft: parseSurveyDocument(edit.text, t) };
    } catch (error) {
      return {
        error: error instanceof SurveyImportError
          ? error
          : new SurveyImportError(t('La structure du formulaire n’a pas pu être validée.')),
      };
    }
  }, [edit, t]);
  const diagnostic = validation?.error;
  const draftChanged = edit && edit.document !== document && edit.text !== source;

  function changeText(text: string) {
    if (!canEdit()) return;
    setEdit((previous) => text === source ? undefined : { document: previous?.document ?? document, text });
  }

  function apply() {
    if (!validation?.draft) return;
    if (onApply(validation.draft)) setEdit(undefined);
  }

  return (
    <div className="fq-editor-panel fq-survey-json-editor">
      <div className="fq-survey-json-source">
        <label htmlFor={id} id={`${id}-label`}>{t('Document SurveyJS')}</label>
        <p className="fq-editor-hint" id={`${id}-help`}>
          {readOnly ? t('Définition du formulaire en lecture seule.') : t('Appliquez le JSON pour mettre à jour le brouillon du formulaire.')}
        </p>
        <Editor
          id={id}
          readOnly={readOnly}
          value={edit?.text ?? source}
          invalid={Boolean(diagnostic)}
          labelledBy={`${id}-label`}
          describedBy={`${id}-help ${id}-diagnostic`}
          onChange={changeText}
        />
      </div>
      {draftChanged && (
        <p className="fq-survey-json-note" role="status">
          {t('Le brouillon a changé pendant la saisie. Appliquer ce JSON remplacera sa version actuelle.')}
        </p>
      )}
      <p className="fq-survey-json-diagnostic" id={`${id}-diagnostic`} role="status" data-error={diagnostic ? true : undefined}>
        {diagnostic && (
          <>
            <strong>{diagnostic.kind === 'syntax' ? t('Erreur de syntaxe') : t('Structure invalide')}</strong>{' · '}
            {diagnostic.message}
          </>
        )}
        {validation?.draft && t('JSON valide. Vous pouvez appliquer les modifications.')}
      </p>
      <div className="fq-editor-actions">
        <button className="fq-editor-button fq-editor-primary" type="button" disabled={readOnly} aria-disabled={!validation?.draft} onClick={apply}>
          {t('Appliquer le JSON')}
        </button>
        <button className="fq-editor-button" type="button" disabled={readOnly} aria-disabled={!edit} onClick={() => setEdit(undefined)}>
          {t('Recharger depuis le brouillon')}
        </button>
        <button className="fq-editor-button" type="button" onClick={onExportForCreator}>
          {t('Exporter pour Creator')}
        </button>
      </div>
    </div>
  );
}
