import { useId, useMemo } from 'react';
import { Model } from 'survey-core';
import 'survey-core/i18n/french';
import { Survey } from 'survey-react-ui';

export interface FormesquisseBuilderProps {
  schema?: object;
}

export function FormesquisseBuilder({ schema }: FormesquisseBuilderProps) {
  const headingId = useId();
  const model = useMemo(() => (schema ? new Model(schema) : undefined), [schema]);

  return (
    <section aria-labelledby={headingId}>
      <h1 id={headingId}>{model ? 'Aperçu du formulaire' : 'Éditeur de formulaires'}</h1>
      {model ? (
        <Survey model={model} />
      ) : (
        <p>Le formulaire est vide. L’ajout de questions sera disponible dans une prochaine étape.</p>
      )}
    </section>
  );
}
