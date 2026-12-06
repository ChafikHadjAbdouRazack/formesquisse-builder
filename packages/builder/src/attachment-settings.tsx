import { useId, useState } from 'react';
import { IntegerSetting } from './question-settings.js';
import { signatureFormats } from './question-types.js';
import type { FileQuestion, SignatureQuestion } from './question-types.js';

export function FileSettings({ question, onChange }: {
  question: FileQuestion;
  onChange: (question: FileQuestion, fromInput?: boolean) => void;
}) {
  const acceptedTypes = Array.isArray(question.acceptedTypes) ? question.acceptedTypes.join(', ') : question.acceptedTypes ?? '';

  return (
    <fieldset className="fq-option-properties">
      <legend>Téléversement</legend>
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
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={question.allowClear ?? true}
          onChange={({ target }) => onChange({ ...question, allowClear: target.checked })} />
        Autoriser l’effacement de la signature
      </label>
      <StorageSettings question={question} onChange={onChange} />
    </fieldset>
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
