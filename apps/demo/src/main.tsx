import { FormesquisseBuilder } from 'formesquisse-builder';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';
import contactSurvey from './contact-survey.json';
import { DemoEditor, readDraft } from './demo-editor';
import { SaveDemo } from './save-demo';
import './style.css';

const mode = new URLSearchParams(window.location.search).get('mode');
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
        {respondent || mode === 'sauvegarde' ? <a href="./">Ouvrir l’éditeur</a> : (
          <nav className="demo-header-links" aria-label="Formulaires de test">
            <a href="?mode=brouillon">Tester le brouillon</a>
            <a href="?mode=apercu">Tester le formulaire SurveyJS</a>
          </nav>
        )}
      </div>
    </header>
    <main className={`demo-container demo-main${respondent ? ' demo-preview' : ''}`}>
      {schema && <FormesquisseBuilder schema={schema} />}
      {testing && !schema && <section><h1>Aucun brouillon à tester</h1><p>Créez ou importez un formulaire dans l’éditeur.</p></section>}
      {confirmation && <section><h1>Redirection réussie</h1><p>Le formulaire a ouvert cette page après sa validation.</p></section>}
      {!respondent && (mode === 'sauvegarde' ? <SaveDemo /> : <DemoEditor />)}
    </main>
  </StrictMode>,
);
