import { useId, useRef, useState } from 'react';
import { settings } from 'survey-core';
import { IntegerSetting, SelectSetting } from './question-settings.js';
import { fileMessages, isEditableText, isSurveyObject, signatureFormats } from './question-types.js';
import type { FileQuestion, SignatureQuestion } from './question-types.js';

const fileSources = { file: 'Fichiers de l’appareil', camera: 'Appareil photo', 'file-camera': 'Fichiers ou appareil photo' };
const cameraModes = { user: 'Caméra avant', environment: 'Caméra arrière' };
const categoryLabels: Record<string, string> = {
  image: 'Images', video: 'Vidéos', audio: 'Audio', document: 'Documents', archive: 'Archives',
};

export function FileSettings({ question, onChange }: {
  question: FileQuestion;
  onChange: (question: FileQuestion, fromInput?: boolean) => void;
}) {
  const acceptedTypes = Array.isArray(question.acceptedTypes) ? question.acceptedTypes.join(', ') : question.acceptedTypes ?? '';
  const source = question.sourceType ?? 'file';
  const categories = Array.isArray(question.acceptedCategories) ? question.acceptedCategories : [];
  const confirmDelete = question.confirmDelete !== false;

  return (
    <fieldset className="fq-option-properties">
      <legend>Téléversement</legend>
      <SelectSetting label="Source des fichiers" value={source} options={fileSources}
        onChange={(sourceType) => onChange({ ...question, sourceType })} />
      {(source === 'camera' || source === 'file-camera') && (
        <SelectSetting label="Caméra préférée" value={question.cameraFacingMode ?? 'user'} options={cameraModes}
          onChange={(cameraFacingMode) => onChange({ ...question, cameraFacingMode })} />
      )}
      {(question.acceptedCategories === undefined || Array.isArray(question.acceptedCategories)) && (
        <fieldset className="fq-option-properties">
          <legend>Catégories de fichiers acceptées</legend>
          {Object.keys(settings.acceptedFileCategories).map((category) => (
            <label key={category} className="fq-required-checkbox">
              <input type="checkbox" checked={categories.includes(category)}
                onChange={({ target }) => onChange({
                  ...question,
                  acceptedCategories: target.checked ? [...categories, category] : categories.filter((value) => value !== category),
                })} />
              {categoryLabels[category] ?? category}
            </label>
          ))}
        </fieldset>
      )}
      <label>
        Filtre du sélecteur de fichiers
        <input
          defaultValue={acceptedTypes} placeholder=".pdf, image/*" spellCheck={false}
          onBlur={({ currentTarget: input }) => {
            if (input.value === acceptedTypes) return;
            input.value = input.value.split(',').map((type) => type.trim()).filter(Boolean).join(',');
            onChange({ ...question, acceptedTypes: input.value || undefined }, true);
          }}
        />
      </label>
      <IntegerSetting label="Taille maximale par fichier (octets)" value={question.maxSize} min={0} placeholder="Sans limite"
        onChange={(maxSize) => onChange({ ...question, maxSize }, true)} />
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={question.allowMultiple ?? false} onChange={({ target }) => onChange({
          ...question, allowMultiple: target.checked, maxFiles: target.checked ? question.maxFiles : undefined,
        })} />
        Autoriser plusieurs fichiers
      </label>
      {question.allowMultiple && (
        <IntegerSetting label="Nombre maximal de fichiers" value={question.maxFiles} min={0} placeholder="1000"
          onChange={(maxFiles) => onChange({ ...question, maxFiles }, true)} />
      )}
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={question.showPreview ?? true}
          onChange={({ target }) => onChange({ ...question, showPreview: target.checked })} />
        Afficher les fichiers sélectionnés
      </label>
      <StorageSettings question={question} onChange={onChange} />
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={confirmDelete} onChange={({ target }) => onChange({ ...question, confirmDelete: target.checked })} />
        Demander confirmation avant la suppression
      </label>
      <details>
        <summary>Messages et boutons de téléversement</summary>
        <div className="fq-editor-fields">
          {Object.entries(fileMessages).map(([name, label]) => {
            const value = question[name];
            const localizations = isSurveyObject(value) ? value : undefined;
            const current = localizations ? localizations.default : value;
            if (!isEditableText(current)) return null;
            return (
              <label key={name}>
                {label}
                <input value={typeof current === 'string' ? current : ''}
                  placeholder={name === 'confirmRemoveMessage' ? 'Retirer le fichier {0} ?' : undefined}
                  onChange={({ target }) => {
                    const text = target.value;
                    const next = localizations ? { ...localizations, default: text || undefined } : text || undefined;
                    onChange({ ...question, [name]: next }, true);
                  }} />
              </label>
            );
          })}
        </div>
      </details>
    </fieldset>
  );
}

export function SignatureSettings({ question, onChange }: {
  question: SignatureQuestion;
  onChange: (question: SignatureQuestion, fromInput?: boolean) => void;
}) {
  return (
    <fieldset className="fq-option-properties">
      <legend>Pavé de signature</legend>
      <IntegerSetting label="Largeur de la signature (px)" value={question.signatureWidth} placeholder="300"
        onChange={(signatureWidth) => onChange({ ...question, signatureWidth }, true)} />
      <IntegerSetting label="Hauteur de la signature (px)" value={question.signatureHeight} placeholder="200"
        onChange={(signatureHeight) => onChange({ ...question, signatureHeight }, true)} />
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={question.signatureAutoScaleEnabled ?? false}
          onChange={({ target }) => onChange({ ...question, signatureAutoScaleEnabled: target.checked })} />
        Adapter l’affichage à la largeur disponible
      </label>
      <label>
        Format de la signature
        <select value={question.dataFormat ?? 'png'} onChange={({ target }) => onChange({
          ...question, dataFormat: target.value as SignatureQuestion['dataFormat'],
        })}>
          {Object.entries(signatureFormats).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <ColorSetting label="Couleur du trait" value={question.penColor}
        onChange={(penColor) => onChange({ ...question, penColor }, true)} />
      <ColorSetting label="Couleur du fond" value={question.backgroundColor}
        onChange={(backgroundColor) => onChange({ ...question, backgroundColor }, true)} />
      {isEditableText(question.backgroundImage) && (
        <label>
          Adresse de l’image de fond
          <input value={typeof question.backgroundImage === 'string' ? question.backgroundImage : ''} spellCheck={false}
            onChange={({ target }) => onChange({ ...question, backgroundImage: target.value || undefined }, true)} />
        </label>
      )}
      <PenWidths question={question} onChange={onChange} />
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={question.allowClear ?? true}
          onChange={({ target }) => onChange({ ...question, allowClear: target.checked })} />
        Autoriser l’effacement de la signature
      </label>
      <StorageSettings question={question} onChange={onChange} />
    </fieldset>
  );
}

function PenWidths({ question, onChange }: {
  question: SignatureQuestion;
  onChange: (question: SignatureQuestion, fromInput?: boolean) => void;
}) {
  const minRef = useRef<HTMLInputElement>(null);
  const maxRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [error, setError] = useState<string>();

  function updateWidths() {
    const min = minRef.current!;
    const max = maxRef.current!;
    const minWidth = min.value ? min.valueAsNumber : 0.5;
    const maxWidth = max.value ? max.valueAsNumber : 2.5;
    if (!min.validity.valid || !max.validity.valid || minWidth <= 0 || maxWidth <= 0) {
      setError('Saisissez des largeurs de trait strictement positives.');
      return;
    }
    if (minWidth > maxWidth) {
      setError('La largeur minimale doit être inférieure ou égale à la largeur maximale.');
      return;
    }
    setError(undefined);
    const penMinWidth = min.value ? minWidth : undefined;
    const penMaxWidth = max.value ? maxWidth : undefined;
    if (penMinWidth !== question.penMinWidth || penMaxWidth !== question.penMaxWidth) {
      onChange({ ...question, penMinWidth, penMaxWidth }, true);
    }
  }

  if (![question.penMinWidth, question.penMaxWidth].every((value) => value === undefined || Number.isFinite(value))) return null;
  return (
    <>
      <label>
        Largeur minimale du trait (px)
        <input type="number" step="any" defaultValue={question.penMinWidth} placeholder="0.5" ref={minRef}
          aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} onBlur={updateWidths} />
      </label>
      <label>
        Largeur maximale du trait (px)
        <input type="number" step="any" defaultValue={question.penMaxWidth} placeholder="2.5" ref={maxRef}
          aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} onBlur={updateWidths} />
      </label>
      {error && <p className="fq-field-error" id={errorId} role="status">{error}</p>}
    </>
  );
}

function StorageSettings<T extends FileQuestion | SignatureQuestion>({ question, onChange }: {
  question: T;
  onChange: (question: T) => void;
}) {
  return (
    <>
      <label>
        Stockage
        <select value={question.storeDataAsText === false ? 'host' : 'inline'} onChange={({ target }) => {
          const storeDataAsText = target.value === 'inline';
          onChange({ ...question, storeDataAsText, waitForUpload: question.waitForUpload ?? !storeDataAsText });
        }}>
          <option value="inline">Contenu dans les réponses</option>
          <option value="host">Application hôte</option>
        </select>
      </label>
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={question.waitForUpload ?? false}
          onChange={({ target }) => onChange({ ...question, waitForUpload: target.checked })} />
        Attendre la fin du téléversement
      </label>
    </>
  );
}

function ColorSetting({ label, value, onChange }: {
  label: string;
  value?: string;
  onChange: (value?: string) => void;
}) {
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);

  return (
    <div>
      <label>
        {label}
        <input defaultValue={value} placeholder="Couleur du thème" spellCheck={false}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined}
          onBlur={({ currentTarget: input }) => {
            const color = input.value.trim();
            const valid = !color || CSS.supports('color', color);
            setInvalid(!valid);
            if (!valid) return;
            input.value = color;
            if (color !== (value ?? '')) onChange(color || undefined);
          }}
        />
      </label>
      {invalid && <p className="fq-field-error" id={errorId} role="status">Saisissez une couleur CSS valide.</p>}
    </div>
  );
}
