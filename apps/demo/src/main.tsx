import { FormesquisseBuilder } from 'formesquisse-builder';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';
import contactSurvey from './contact-survey.json';
import { DemoEditor } from './demo-editor';
import './style.css';

const preview = new URLSearchParams(window.location.search).get('mode') === 'apercu';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <header className="demo-header">
      <div className="demo-container demo-header-content">
        <span className="demo-brand">
          <span className="demo-brand-mark" aria-hidden="true" />
          Formesquisse Builder
        </span>
        <a href={preview ? './' : '?mode=apercu'}>
          {preview ? 'Ouvrir l’éditeur' : 'Tester le formulaire SurveyJS'}
        </a>
      </div>
    </header>
    <main className={`demo-container demo-main${preview ? ' demo-preview' : ''}`}>
      {preview ? <FormesquisseBuilder schema={contactSurvey} /> : <DemoEditor />}
    </main>
  </StrictMode>,
);
