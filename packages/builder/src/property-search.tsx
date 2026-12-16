import { useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, Ref } from 'react';
import { useEditorLocalization } from './editor-localization.js';

function normalize(text: string) {
  return text.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// Only direct caption text is searchable. Descendants can contain answers,
// imported JSON, reference names, select options or the text of a textarea.
function caption(element: Element) {
  return Array.from(element.childNodes, node => node.nodeType === Node.TEXT_NODE ? node.textContent : '').join(' ');
}

function indexProperties(root: HTMLElement) {
  const entries: { element: HTMLElement; terms: string[] }[] = [];
  const branches: HTMLElement[] = [];

  function visit(element: HTMLElement, groups: string[]) {
    if (element.matches('.fq-question-actions, .fq-preserved-properties')) {
      branches.push(element);
      return;
    }
    const key = element.dataset.fqProperty;
    if (key) {
      // Host editors may render arbitrary values, even inside labels.
      const custom = element.matches('.fq-custom-property');
      const labels = custom
        ? element.querySelectorAll(':scope > [data-fq-caption]')
        : element.querySelectorAll('legend, label:not([data-fq-answer]), .fq-editor-hint:not([role]), small, .fq-editor-actions > button');
      const terms = [key, ...Array.from(labels, caption), ...groups];
      if (element.matches('label')) terms.push(caption(element));
      if (!custom) {
        for (const nested of element.querySelectorAll<HTMLElement>('[data-fq-property]')) {
          terms.push(nested.dataset.fqProperty!);
        }
      }
      entries.push({ element, terms: terms.map(normalize) });
      branches.push(element);
      return;
    }
    const heading = element.querySelector<HTMLElement>(':scope > legend, :scope > summary');
    const context = heading ? [...groups, heading.dataset.fqGroup ?? '', caption(heading),
      ...Array.from(element.querySelectorAll(':scope > .fq-editor-hint:not([role])'), caption)] : groups;
    const start = entries.length;
    for (const child of Array.from(element.children)) {
      if (!(child instanceof HTMLElement) || child === heading) continue;
      if (child.matches('[data-fq-property], div, fieldset, details')) visit(child, context);
      else if (!heading && !child.matches('.fq-field-error')) branches.push(child);
    }
    // A collection with no rows still exposes its Add button.
    if (heading?.dataset.fqGroup && entries.length === start && element.querySelector('button')) {
      entries.push({ element, terms: context.map(normalize) });
    }
    if (element !== root) branches.push(element);
  }
  visit(root, []);
  return { entries, branches };
}

export function SearchableProperties({ children, readOnly, clearRef }: {
  children: ReactNode;
  readOnly: boolean;
  clearRef: Ref<HTMLButtonElement>;
}) {
  const { t } = useEditorLocalization();
  const controls = useRef<HTMLFieldSetElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [count, setCount] = useState(0);
  const search = normalize(query);
  const index = useRef<ReturnType<typeof indexProperties> | null>(null);

  useLayoutEffect(() => {
    const root = controls.current!;
    if (!search) {
      index.current = null;
      return;
    }
    const sections = new Map<HTMLDetailsElement, boolean>();
    function filter() {
      const { entries, branches } = index.current ??= indexProperties(root);
      const visible = new Set<HTMLElement>();
      let matches = 0;
      for (const { element, terms } of entries) {
        if (!terms.some(term => term.includes(search))) continue;
        matches++;
        for (let node: HTMLElement | null = element; node && node !== root; node = node.parentElement) visible.add(node);
      }
      for (const branch of branches) branch.toggleAttribute('data-fq-filtered', !visible.has(branch));
      for (const node of visible) {
        if (!(node instanceof HTMLDetailsElement)) continue;
        if (!sections.has(node)) sections.set(node, node.open);
        node.open = true;
      }
      setCount(matches);
    }
    filter();
    // Conditional controls and localized captions can change inside a child
    // without rendering this component. Never observe our own visibility flags.
    const observer = new MutationObserver(() => {
      index.current = indexProperties(root);
      filter();
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['data-fq-property', 'data-fq-group'] });
    return () => {
      observer.disconnect();
      for (const [section, open] of sections) section.open = open;
      for (const branch of index.current?.branches ?? []) branch.removeAttribute('data-fq-filtered');
    };
  }, [search]);

  function clear() {
    setQuery('');
    input.current?.focus();
  }

  function focusResult(event: KeyboardEvent<HTMLInputElement>) {
    if (!search || event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (readOnly) return;
    for (const { element } of index.current?.entries ?? []) {
      if (element.hasAttribute('data-fq-filtered')) continue;
      const targets = element.querySelectorAll<HTMLElement>(
        'input, textarea, select, button, [contenteditable="true"], [tabindex]',
      );
      for (const target of targets) {
        if (target.matches(':disabled, [aria-disabled="true"]') || !target.getClientRects().length) continue;
        target.focus();
        if (document.activeElement === target) return;
      }
    }
  }

  return (
    <>
      <div className="fq-editor-fields fq-property-search">
        <label>
          {t('Rechercher une propriété')}
          <input ref={input} onKeyDown={focusResult} type="search" autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="fq-editor-actions">
          <span role="status">{search && (count === 0 ? t('Aucun résultat.') :
            count === 1 ? t('1 résultat') : t('{0} résultats', count))}</span>
          {query && <button ref={clearRef} className="fq-editor-button" type="button" onClick={clear}>{t('Effacer')}</button>}
        </div>
      </div>
      <fieldset ref={controls} className="fq-editor-controls" disabled={readOnly}>{children}</fieldset>
    </>
  );
}

// Validation belongs to individual fields. Keep an index scoped to this editor,
// including controls hidden by the property filter or a closed details section.
export function PropertyErrors({ panelId, reveal }: { panelId: string; reveal: () => void }) {
  const { t } = useEditorLocalization();
  const [errors, setErrors] = useState<{ field: HTMLElement; message: string }[]>([]);
  const [destination, setDestination] = useState<HTMLElement>();

  useLayoutEffect(() => {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const update = () => {
      const fields = panel.querySelectorAll<HTMLElement>('[aria-invalid="true"]:not(:disabled)');
      setErrors(Array.from(fields, field => {
        const descriptions = field.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
        const message = descriptions.map(id => document.getElementById(id))
          .find(node => node?.matches('.fq-field-error'))?.textContent;
        return { field, message: message || field.closest('label')?.textContent?.trim() || t('Propriétés') };
      }));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(panel, { subtree: true, attributes: true, attributeFilter: ['aria-invalid', 'disabled', 'aria-describedby'],
      childList: true, characterData: true });
    return () => observer.disconnect();
  }, [panelId, t]);

  useLayoutEffect(() => {
    if (!destination) return;
    for (let node = destination.parentElement; node && node.id !== panelId; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement) node.open = true;
    }
    destination.focus({ preventScroll: true });
    destination.scrollIntoView({ block: 'center' });
    setDestination(undefined);
  }, [destination, panelId]);

  return errors.map(({ field, message }, index) => (
    <button type="button" key={index} className="fq-editor-button fq-correct" title={message}
      aria-label={t('Corriger {0} · {1}', index + 1, message)} onClick={() => {
        reveal();
        document.getElementById(panelId)?.querySelector<HTMLButtonElement>('.fq-property-search button')?.click();
        setDestination(field);
      }}>{t('Corriger {0}', index + 1)}</button>
  ));
}
