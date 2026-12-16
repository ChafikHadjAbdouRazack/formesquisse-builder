import type { createFormesquisseCollaboration } from 'formesquisse-builder';
import { useRef, useState } from 'react';
import './conflicts.css';

type Session = ReturnType<typeof createFormesquisseCollaboration>;

export function Conflicts({ session, writable, english, refresh, busy, setBusy, interrupt }: {
  session: Session;
  writable: boolean;
  english?: boolean;
  refresh: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  interrupt: () => void;
}) {
  const [notice, setNotice] = useState({ text: '' });
  const message = useRef<HTMLParagraphElement>(null);
  function announce(text: string) {
    setNotice({ text });
    requestAnimationFrame(() => message.current?.focus());
  }
  const t = (fr: string, en: string) => english ? en : fr;
  const properties: Record<string, string> = {
    title: t('Libellé', 'Label'), description: t('Texte d’aide', 'Help text'),
    restore: t('Élément supprimé', 'Deleted item'), order: t('Ordre', 'Order'), structure: t('Structure du formulaire', 'Form structure'),
  };

  async function apply(id: number, revision: number, replaceDocument: boolean) {
    setBusy(true);
    try {
      const result = await session.reapply(id, revision, replaceDocument);
      announce({
        confirm: t('Vérifiez le formulaire complet.', 'Review the entire form.'),
        applied: t('Proposition publiée.', 'Proposal published.'),
        denied: t('Écriture refusée. La proposition reste disponible.', 'Write denied. Your proposal is still available.'),
        busy: t('Synchronisation en cours. Réessayez.', 'Sync in progress. Try again.'),
        review: t('La révision a changé. Comparez à nouveau les versions.', 'Revision changed. Compare the versions again.'),
      }[result]);
      refresh();
    } catch {
      interrupt();
    } finally {
      setBusy(false);
    }
  }

  return <>
    <p ref={message} tabIndex={-1} role="status" hidden={!notice.text}>{notice.text}</p>
    {session.conflicts.map(({ id, names, property, values, accepted, proposal, wholeDocument }) => {
      const stale = accepted.revision !== session.revision;
      const headings = [t('Base', 'Base'), t('Ma proposition', 'My proposal'), t('Version partagée', 'Shared version')];
      return <article className="conflict" key={id}>
        <strong role="alert">{[...names, properties[property] ?? property].join(' › ')}</strong>
        {' · ' + t('Révision ', 'Revision ') + accepted.revision}
        <div className="conflict-values">
          {values.map((value, index) => <div key={index}>
            <b>{headings[index]}</b>
            <pre tabIndex={0}>{JSON.stringify(value, null, 2) ?? t('Absent', 'Missing')}</pre>
          </div>)}
        </div>
        {wholeDocument && <p>{t('Réappliquer remplacera tout le formulaire et pourra restaurer des éléments supprimés.',
          'Reapplying replaces the entire form and may restore deleted items.')}</p>}
        {stale && <p>{t('Une nouvelle révision est disponible.', 'A new revision is available.')}</p>}
        <div className="coedit-row">
          <button disabled={busy} onClick={() => {
            session.keepShared(id);
            announce(t('Version partagée conservée.', 'Shared version kept.'));
          }}>{t('Garder la version partagée', 'Keep shared version')}</button>
          <button disabled={!writable || busy || session.hasPendingChanges}
            onClick={() => void apply(id, accepted.revision, wholeDocument)}>
            {stale ? t('Comparer à nouveau', 'Compare again') : wholeDocument
              ? t('Remplacer tout le formulaire', 'Replace entire form')
              : property === 'restore' ? t('Restaurer cet élément', 'Restore this item') : t('Réappliquer ma proposition', 'Reapply my proposal')}
          </button>
          <a download={'proposition-' + id + '.json'}
            href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(proposal.document, null, 2))}>
            {t('Récupérer une copie', 'Download a copy')}
          </a>
        </div>
      </article>;
    })}
  </>;
}
