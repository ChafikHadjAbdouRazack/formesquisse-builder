import { useId } from 'react';

export function FormesquisseBuilder() {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h1 id={headingId}>Éditeur de formulaires</h1>
      <p>Le formulaire est vide. L’ajout de questions sera disponible dans une prochaine étape.</p>
    </section>
  );
}
