import { useId, useRef, useState } from 'react';
import { settings } from 'survey-core';
import { useEditorLocalization } from './editor-localization.js';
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
  const { t } = useEditorLocalization();
  const acceptedTypes = Array.isArray(question.acceptedTypes) ? question.acceptedTypes.join(', ') : question.acceptedTypes ?? '';
  const source = question.sourceType ?? 'file';
  const categories = Array.isArray(question.acceptedCategories) ? question.acceptedCategories : [];
  const confirmDelete = question.confirmDelete !== false;

  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Téléversement')}</legend>
      <SelectSetting propertyKey="sourceType" label={t('Source des fichiers')} value={source} options={fileSources}
        onChange={(sourceType) => onChange({ ...question, sourceType })} />
      {(source === 'camera' || source === 'file-camera') && (
        <SelectSetting propertyKey="cameraFacingMode" label={t('Caméra préférée')} value={question.cameraFacingMode ?? 'user'} options={cameraModes}
          onChange={(cameraFacingMode) => onChange({ ...question, cameraFacingMode })} />
      )}
      {(question.acceptedCategories === undefined || Array.isArray(question.acceptedCategories)) && (
        <fieldset data-fq-property="acceptedCategories" className="fq-option-properties">
          <legend>{t('Catégories de fichiers acceptées')}</legend>
          {Object.keys(settings.acceptedFileCategories).map((category) => (
            <label key={category} className="fq-required-checkbox">
              <input type="checkbox" checked={categories.includes(category)}
                onChange={({ target }) => onChange({
                  ...question,
                  acceptedCategories: target.checked ? [...categories, category] : categories.filter((value) => value !== category),
                })} />
              {t(categoryLabels[category] ?? category)}
            </label>
          ))}
        </fieldset>
      )}
      <label data-fq-property="acceptedTypes">
        {t('Filtre du sélecteur de fichiers')}
        <input
          defaultValue={acceptedTypes} placeholder=".pdf, image/*" spellCheck={false}
          onBlur={({ currentTarget: input }) => {
            if (input.value === acceptedTypes) return;
            input.value = input.value.split(',').map((type) => type.trim()).filter(Boolean).join(',');
            onChange({ ...question, acceptedTypes: input.value || undefined }, true);
          }}
        />
      </label>
      <IntegerSetting propertyKey="maxSize" label={t('Taille maximale par fichier (octets)')} value={question.maxSize} min={0} placeholder={t('Sans limite')}
        onChange={(maxSize) => onChange({ ...question, maxSize }, true)} />
      <label data-fq-property="allowMultiple" className="fq-required-checkbox">
        <input type="checkbox" checked={question.allowMultiple ?? false} onChange={({ target }) => onChange({
          ...question, allowMultiple: target.checked, maxFiles: target.checked ? question.maxFiles : undefined,
        })} />
        {t('Autoriser plusieurs fichiers')}
      </label>
      {question.allowMultiple && (
        <IntegerSetting propertyKey="maxFiles" label={t('Nombre maximal de fichiers')} value={question.maxFiles} min={0} placeholder="1000"
          onChange={(maxFiles) => onChange({ ...question, maxFiles }, true)} />
      )}
      <label data-fq-property="showPreview" className="fq-required-checkbox">
        <input type="checkbox" checked={question.showPreview ?? true}
          onChange={({ target }) => onChange({ ...question, showPreview: target.checked })} />
        {t('Afficher les fichiers sélectionnés')}
      </label>
      <StorageSettings question={question} onChange={onChange} />
      <label data-fq-property="confirmDelete" className="fq-required-checkbox">
        <input type="checkbox" checked={confirmDelete} onChange={({ target }) => onChange({ ...question, confirmDelete: target.checked })} />
        {t('Demander confirmation avant la suppression')}
      </label>
      <details>
        <summary>{t('Messages et boutons de téléversement')}</summary>
        <div className="fq-editor-fields">
          {Object.entries(fileMessages).map(([name, label]) => {
            const value = question[name];
            const localizations = isSurveyObject(value) ? value : undefined;
            const current = localizations ? localizations.default : value;
            if (!isEditableText(current)) return null;
            return (
              <label data-fq-property={name} key={name}>
                {t(label)}
                <input value={typeof current === 'string' ? current : ''}
                  placeholder={name === 'confirmRemoveMessage' ? t('Retirer le fichier {0} ?') : undefined}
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
  const { t } = useEditorLocalization();
  return (
    <fieldset className="fq-option-properties">
      <legend>{t('Pavé de signature')}</legend>
      <IntegerSetting propertyKey="signatureWidth" label={t('Largeur de la signature (px)')} value={question.signatureWidth} placeholder="300"
        onChange={(signatureWidth) => onChange({ ...question, signatureWidth }, true)} />
      <IntegerSetting propertyKey="signatureHeight" label={t('Hauteur de la signature (px)')} value={question.signatureHeight} placeholder="200"
        onChange={(signatureHeight) => onChange({ ...question, signatureHeight }, true)} />
      <label data-fq-property="signatureAutoScaleEnabled" className="fq-required-checkbox">
        <input type="checkbox" checked={question.signatureAutoScaleEnabled ?? false}
          onChange={({ target }) => onChange({ ...question, signatureAutoScaleEnabled: target.checked })} />
        {t('Adapter l’affichage à la largeur disponible')}
      </label>
      <label data-fq-property="dataFormat">
        {t('Format de la signature')}
        <select value={question.dataFormat ?? 'png'} onChange={({ target }) => onChange({
          ...question, dataFormat: target.value as SignatureQuestion['dataFormat'],
        })}>
          {Object.entries(signatureFormats).map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}
        </select>
      </label>
      <ColorSetting propertyKey="penColor" label={t('Couleur du trait')} value={question.penColor}
        onChange={(penColor) => onChange({ ...question, penColor }, true)} />
      <ColorSetting propertyKey="backgroundColor" label={t('Couleur du fond')} value={question.backgroundColor}
        onChange={(backgroundColor) => onChange({ ...question, backgroundColor }, true)} />
      {isEditableText(question.backgroundImage) && (
        <label data-fq-property="backgroundImage">
          {t('Adresse de l’image de fond')}
          <input value={typeof question.backgroundImage === 'string' ? question.backgroundImage : ''} spellCheck={false}
            onChange={({ target }) => onChange({ ...question, backgroundImage: target.value || undefined }, true)} />
        </label>
      )}
      <PenWidths question={question} onChange={onChange} />
      <label data-fq-property="allowClear" className="fq-required-checkbox">
        <input type="checkbox" checked={question.allowClear ?? true}
          onChange={({ target }) => onChange({ ...question, allowClear: target.checked })} />
        {t('Autoriser l’effacement de la signature')}
      </label>
      <StorageSettings question={question} onChange={onChange} />
    </fieldset>
  );
}

function PenWidths({ question, onChange }: {
  question: SignatureQuestion;
  onChange: (question: SignatureQuestion, fromInput?: boolean) => void;
}) {
  const { t } = useEditorLocalization();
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
      <label data-fq-property="penMinWidth">
        {t('Largeur minimale du trait (px)')}
        <input type="number" step="any" defaultValue={question.penMinWidth} placeholder="0.5" ref={minRef}
          aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} onBlur={updateWidths} />
      </label>
      <label data-fq-property="penMaxWidth">
        {t('Largeur maximale du trait (px)')}
        <input type="number" step="any" defaultValue={question.penMaxWidth} placeholder="2.5" ref={maxRef}
          aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} onBlur={updateWidths} />
      </label>
      {error && <p className="fq-field-error" id={errorId} role="status">{t(error)}</p>}
    </>
  );
}

function StorageSettings<T extends FileQuestion | SignatureQuestion>({ question, onChange }: {
  question: T;
  onChange: (question: T) => void;
}) {
  const { t } = useEditorLocalization();
  return (
    <>
      <label data-fq-property="storeDataAsText">
        {t('Stockage')}
        <select value={question.storeDataAsText === false ? 'host' : 'inline'} onChange={({ target }) => {
          const storeDataAsText = target.value === 'inline';
          onChange({ ...question, storeDataAsText, waitForUpload: question.waitForUpload ?? !storeDataAsText });
        }}>
          <option value="inline">{t('Contenu dans les réponses')}</option>
          <option value="host">{t('Application hôte')}</option>
        </select>
      </label>
      <label data-fq-property="waitForUpload" className="fq-required-checkbox">
        <input type="checkbox" checked={question.waitForUpload ?? false}
          onChange={({ target }) => onChange({ ...question, waitForUpload: target.checked })} />
        {t('Attendre la fin du téléversement')}
      </label>
    </>
  );
}

function ColorSetting({ propertyKey, label, value, onChange }: {
  propertyKey?: string;
  label: string;
  value?: string;
  onChange: (value?: string) => void;
}) {
  const { t } = useEditorLocalization();
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);

  return (
    <div data-fq-property={propertyKey}>
      <label>
        {t(label)}
        <input defaultValue={value} placeholder={t('Couleur du thème')} spellCheck={false}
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
      {invalid && <p className="fq-field-error" id={errorId} role="status">{t('Saisissez une couleur CSS valide.')}</p>}
    </div>
  );
}
