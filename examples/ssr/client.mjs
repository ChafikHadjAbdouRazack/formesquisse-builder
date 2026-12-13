import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import 'formesquisse-builder/editor.css';
import 'formesquisse-builder/survey.css';
import { App } from './app.mjs';

hydrateRoot(document.getElementById('root'), createElement(App), {
  onRecoverableError(error) { console.error(error); },
});
