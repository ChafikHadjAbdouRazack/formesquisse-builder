import { useLayoutEffect, useRef, useState } from 'react';

export function CardTitleEdit({ label, value, onCommit }: {
  label: string;
  value: string;
  onCommit: (title: string) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [original, setOriginal] = useState<string>();
  const editing = original !== undefined && original === value;
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!editing && original !== undefined) setOriginal(undefined);
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      button.current?.focus();
    }
  }, [editing, original]);
  return (
    <>
      <button type="button" ref={button} className="fq-editor-button" hidden={editing}
        onClick={() => setOriginal(value)}>{label}</button>
      {editing && (
        <input className="fq-card-title-input" aria-label={label} defaultValue={value} autoFocus
          onFocus={event => event.currentTarget.select()}
          onBlur={event => {
            const next = event.currentTarget.value;
            setOriginal(undefined);
            if (next !== value) onCommit(next);
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Escape') event.currentTarget.value = value;
            restoreFocus.current = true;
            event.currentTarget.blur();
          }} />
      )}
    </>
  );
}
