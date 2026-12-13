import { createElement as h, useEffect, useState } from 'react';

export function App() {
  const [Builder, setBuilder] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    import('formesquisse-builder')
      .then(({ FormesquisseBuilder }) => setBuilder(() => FormesquisseBuilder))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return h('p', { role: 'alert' }, 'Chargement impossible.');
  return Builder ? h(Builder) : h('p', null, 'Chargement de l’éditeur…');
}
