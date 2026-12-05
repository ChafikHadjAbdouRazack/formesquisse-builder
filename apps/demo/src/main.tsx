import { FormesquisseBuilder } from 'formesquisse-builder';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <header className="demo-header">
      <div className="demo-container">Formesquisse Builder</div>
    </header>
    <main className="demo-container demo-main">
      <FormesquisseBuilder />
    </main>
  </StrictMode>,
);
