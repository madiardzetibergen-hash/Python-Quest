import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  readOnly?: boolean;
  ariaLabel?: string;
}

const pythonQuestTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#161F30',
      color: '#F3EADA',
      height: '100%',
      minHeight: '260px',
    },
    '.cm-content': {
      caretColor: '#FBCB48',
      padding: '12px 4px',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#FBCB48',
      borderLeftWidth: '2px',
    },
    '.cm-gutters': {
      backgroundColor: '#121A29',
      color: '#6C7D9C',
      borderRight: '1px solid #26334D',
      paddingRight: '6px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(251, 203, 72, 0.07)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(251, 203, 72, 0.12)',
      color: '#FBCB48',
    },
    '&.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(251, 203, 72, 0.28)',
    },
    '.cm-selectionBackground': {
      backgroundColor: 'rgba(112, 211, 87, 0.2)',
    },
  },
  { dark: true },
);

const pythonQuestHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#7CC4FF', fontWeight: '700' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#F5ECDA' },
  { tag: [t.function(t.variableName), t.labelName], color: '#FBCB48' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#8AE373' },
  { tag: [t.definition(t.name), t.separator], color: '#E8EEF8' },
  { tag: [t.number, t.integer, t.float], color: '#FF9E7D' },
  { tag: [t.string, t.special(t.string)], color: '#9BE888' },
  { tag: [t.bool], color: '#FFB86C', fontWeight: '700' },
  { tag: [t.operator, t.operatorKeyword], color: '#FFD97D' },
  { tag: [t.comment, t.meta], color: '#7F91B2', fontStyle: 'italic' },
  { tag: t.invalid, color: '#FF7B72' },
]);

export function CodeEditor({
  value,
  onChange,
  readOnly = false,
  ariaLabel = 'Редактор кода Python',
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        indentUnit.of('    '),
        python(),
        pythonQuestTheme,
        syntaxHighlighting(pythonQuestHighlight),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        EditorView.contentAttributes.of({
          'aria-label': ariaLabel,
          spellcheck: 'false',
          autocapitalize: 'off',
          autocomplete: 'off',
          autocorrect: 'off',
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate when readOnly changes to toggle editability cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, ariaLabel]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div
      ref={hostRef}
      className="min-h-[260px] flex-1 overflow-hidden rounded-xl border-2 border-[#2D3B57] bg-[#161F30]"
      data-testid="python-code-editor"
    />
  );
}
