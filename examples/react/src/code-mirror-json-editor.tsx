import { json } from '@codemirror/lang-json';
import { EditorView } from '@codemirror/view';
import CodeMirror from '@uiw/react-codemirror';
import type { FormesquisseJsonEditorProps } from 'formesquisse-builder';
import { useMemo } from 'react';

const jsonSyntax = json();
const editorTheme = EditorView.theme({
  '&': { border: '1px solid #b9cdce', borderRadius: '0.5rem', overflow: 'hidden' },
  '&:focus-within': { outline: '2px solid var(--fq-accent, #00696d)', outlineOffset: '2px' },
  '&.cm-editor .cm-scroller': { fontSize: '1rem', lineHeight: '1.45' },
});

export function CodeMirrorJsonEditor({ value, onChange, readOnly, invalid, id, labelledBy, describedBy }: FormesquisseJsonEditorProps) {
  const extensions = useMemo(() => [jsonSyntax, editorTheme, EditorView.contentAttributes.of({
    id,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    'aria-invalid': String(invalid),
    'aria-readonly': String(readOnly),
    tabindex: '0',
    spellcheck: 'false',
  }), EditorView.lineWrapping], [id, labelledBy, describedBy, invalid, readOnly]);

  return (
    <div dir="ltr" style={{ minWidth: 0 }}>
      <CodeMirror
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        editable={!readOnly}
        extensions={extensions}
        height="22rem"
      />
    </div>
  );
}
