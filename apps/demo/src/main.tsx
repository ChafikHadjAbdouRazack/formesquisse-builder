import { FormesquisseBuilder, parseFormesquisseDocument } from 'formesquisse-builder';
import { PublicDemo } from './collection-demo';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';
import contactSurvey from './contact-survey.json';
import { DemoEditor, readDraft } from './demo-editor';
import creatorSurvey from '../../../docs/exemples/portabilite-creator.json';
import creatorTheme from '../../../docs/exemples/portabilite-creator-theme.json';
import './style.css';

const CollaborationDemo = lazy(async () => ({ default: (await import('./collaboration-demo')).CollaborationDemo }));
const SaveDemo = lazy(async () => ({ default: (await import('./save-demo')).SaveDemo }));
const mode = new URLSearchParams(window.location.search).get('mode');
const creatorDocument = mode === 'creator'
  ? parseFormesquisseDocument(JSON.stringify({ ...creatorSurvey, formesquisseTheme: creatorTheme }))
  : undefined;
const example = mode === 'apercu';
const testing = mode === 'brouillon';
const confirmation = mode === 'confirmation-test';
const respondent = example || testing || confirmation;
const schema = example ? contactSurvey : testing ? readDraft().document : undefined;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <header className="demo-header">
      <div className="demo-container demo-header-content">
        <span className="demo-brand">
          <span className="demo-brand-mark" aria-hidden="true" />
          Formesquisse Builder
        </span>
        {creatorDocument || respondent || mode === 'sauvegarde' || mode === 'coedition' ? <a href="./">Ouvrir l’éditeur</a> : (
          <nav className="demo-header-links" aria-label="Formulaires de test">
            <a href="?mode=creator">Essayer l’exemple Creator</a>
            <a href="?mode=coedition">Tester la coédition</a>
            <a href="?mode=brouillon">Tester le brouillon</a>
            <a href="?mode=apercu">Tester le formulaire SurveyJS</a>
          </nav>
        )}
      </div>
    </header>
    <main className={`demo-container demo-main${respondent ? ' demo-preview' : ''}`}>
      {schema && <PublicDemo schema={schema} />}
      {testing && !schema && <section><h1>Aucun brouillon à tester</h1><p>Créez ou importez un formulaire dans l’éditeur.</p></section>}
      {confirmation && <section><h1>Redirection réussie</h1><p>Le formulaire a ouvert cette page après sa validation.</p></section>}
      {creatorDocument && (
        <>
          <p>Exemple Creator bilingue avec thème. Vos modifications restent ici jusqu’au rechargement de la page.</p>
          <FormesquisseBuilder document={creatorDocument} />
        </>
      )}
      {!creatorDocument && !respondent && (
        <Suspense fallback={<p role="status">Chargement de la démo…</p>}>
          {mode === 'coedition' ? <CollaborationDemo /> : mode === 'sauvegarde' ? <SaveDemo /> : <DemoEditor />}
        </Suspense>
      )}
    </main>
    {import.meta.env.PROD && (
      <footer className="demo-container demo-footer">
        <a href="./licenses.md">Licences des dépendances</a>
      </footer>
    )}
  </StrictMode>,
);
