import { useId, useMemo, useState } from 'react';
import type { SurveyObject } from './question-types.js';
import { SurveyImportError, parseSurveyDocument } from './survey-document.js';
import type { SurveyDraft } from './survey-document.js';

interface JsonEdit {
  document: SurveyObject;
  text: string;
}

export function SurveyJsonEditor({ document, onApply, onExportForCreator, readOnly }: {
  document: SurveyObject;
  onApply: (draft: SurveyDraft) => void;
  onExportForCreator: () => void;
  readOnly: boolean;
}) {
  const id = useId();
  const [pendingEdit, setEdit] = useState<JsonEdit>();
  const edit = readOnly ? undefined : pendingEdit;
  const source = useMemo(() => JSON.stringify(document, null, 2), [document]);
  const validation = useMemo(() => {
    if (!edit) return;

    try {
      return { draft: parseSurveyDocument(edit.text) };
    } catch (error) {
      return {
        error: error instanceof SurveyImportError
          ? error
          : new SurveyImportError('La structure du formulaire n’a pas pu être validée.'),
      };
    }
  }, [edit]);
  const diagnostic = validation?.error;
  const draftChanged = edit && edit.document !== document && edit.text !== source;

  function apply() {
    if (!validation?.draft) return;
    onApply(validation.draft);
    setEdit(undefined);
  }

  return (
    <div className="fq-editor-panel fq-survey-json-editor">
      <div className="fq-survey-json-source">
        <label htmlFor={id}>Document SurveyJS</label>
        <p className="fq-editor-hint" id={`${id}-help`}>
          {readOnly ? 'Définition du formulaire en lecture seule.' : 'Appliquez le JSON pour mettre à jour le brouillon du formulaire.'}
        </p>
        <textarea
          id={id}
          rows={14}
          readOnly={readOnly}
          value={edit?.text ?? source}
          aria-invalid={diagnostic ? true : undefined}
          aria-describedby={`${id}-help ${id}-diagnostic`}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          onChange={(event) => {
            const text = event.target.value;
            setEdit(text === source ? undefined : { document: edit?.document ?? document, text });
          }}
        />
      </div>
      {draftChanged && (
        <p className="fq-survey-json-note" role="status">
          Le brouillon a changé pendant la saisie. Appliquer ce JSON remplacera sa version actuelle.
        </p>
      )}
      <p className="fq-survey-json-diagnostic" id={`${id}-diagnostic`} role="status" data-error={diagnostic ? true : undefined}>
        {diagnostic && (
          <>
            <strong>{diagnostic.kind === 'syntax' ? 'Erreur de syntaxe' : 'Structure invalide'}</strong>{' · '}
            {diagnostic.message}
          </>
        )}
        {validation?.draft && 'JSON valide. Vous pouvez appliquer les modifications.'}
      </p>
      <div className="fq-editor-actions">
        <button className="fq-editor-button fq-editor-primary" type="button" disabled={readOnly} aria-disabled={!validation?.draft} onClick={apply}>
          Appliquer le JSON
        </button>
        <button className="fq-editor-button" type="button" disabled={readOnly} aria-disabled={!edit} onClick={() => setEdit(undefined)}>
          Recharger depuis le brouillon
        </button>
        <button className="fq-editor-button" type="button" onClick={onExportForCreator}>
          Exporter pour Creator
        </button>
      </div>
    </div>
  );
}
