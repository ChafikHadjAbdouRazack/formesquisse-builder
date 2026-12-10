import type { FormesquissePropertyEditorProps, FormesquissePropertyGroup } from 'formesquisse-builder';
import { Serializer } from 'survey-core';
import { compositeType } from './custom-palette';

if (!Serializer.findProperty(compositeType, 'canalDeSuivi')) {
  Serializer.addProperty(compositeType, { name: 'canalDeSuivi', type: 'string' });
}

function ContactChannel({ id, labelledBy, describedBy, value, readOnly, onChange }: FormesquissePropertyEditorProps) {
  const channel = value === undefined || value === 'courriel' || value === 'telephone' ? value ?? '' : 'imported';
  return (
    <select id={id} aria-labelledby={labelledBy} aria-describedby={describedBy} value={channel} disabled={readOnly}
      onChange={(event) => onChange(event.currentTarget.value || undefined)}>
      {channel === 'imported' && <option value="imported" disabled>Valeur importée</option>}
      <option value="">Aucun</option>
      <option value="courriel">Courriel</option>
      <option value="telephone">Téléphone</option>
    </select>
  );
}

function TextProperty({ id, labelledBy, describedBy, value, readOnly, onChange }: FormesquissePropertyEditorProps) {
  return (
    <input id={id} aria-labelledby={labelledBy} aria-describedby={describedBy} readOnly={readOnly}
      value={typeof value === 'string' ? value : ''} onChange={(event) => onChange(event.currentTarget.value || undefined)} />
  );
}

function ExternalReference({ id, labelledBy, describedBy, value, readOnly, onChange }: FormesquissePropertyEditorProps) {
  const reference = value !== null && typeof value === 'object' && 'service' in value && typeof value.service === 'string'
    ? value as { service: string; version?: number }
    : undefined;
  return (
    <input id={id} aria-labelledby={labelledBy} aria-describedby={describedBy} readOnly={readOnly}
      value={reference?.service ?? ''} onChange={(event) => {
        const service = event.currentTarget.value;
        onChange(service || reference ? { ...reference, service } : undefined);
      }} />
  );
}

export const customPropertyGroups: readonly FormesquissePropertyGroup[] = [
  {
    id: 'suivi', label: 'Suivi du contact', target: { type: compositeType },
    properties: [
      { name: 'canalDeSuivi', label: 'Canal de suivi', description: 'Choisissez le canal utilisé pour traiter ce contact.', editor: ContactChannel },
      { name: 'codeInterne', label: 'Code interne', description: 'Saisissez le code utilisé par votre équipe.', editor: TextProperty },
    ],
  },
  {
    id: 'classement', label: 'Classement', target: { type: compositeType },
    properties: [{ name: 'dossierInterne', label: 'Dossier interne', editor: TextProperty }],
  },
  {
    id: 'integration', label: 'Intégration', target: 'survey',
    properties: [{ name: 'referenceExterne', label: 'Service de référence', editor: ExternalReference }],
  },
  {
    id: 'traitement', label: 'Traitement de la page', target: 'page',
    properties: [{ name: 'codeTraitement', label: 'Code de traitement', editor: TextProperty }],
  },
];
