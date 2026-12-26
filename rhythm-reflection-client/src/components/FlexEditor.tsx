import { useState } from 'react';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { ListItemNode, ListNode } from '@lexical/list';
import type { EditorState } from 'lexical';

function serialize(state: EditorState): string {
  const object = state.toJSON();
  return JSON.stringify(object);
}

export function FlexEditor({ initialJson, onChange, placeholder = 'Start writing…' }: { initialJson?: string; onChange: (json: string) => void; placeholder?: string }) {
  const [content] = useState(() => {
    if (!initialJson) return undefined;
    try { return JSON.parse(initialJson); } catch { return undefined; }
  });

  return (
    <LexicalComposer
      initialConfig={{
        namespace: 'rr-flex-editor',
        theme: {
          paragraph: 'muted',
          heading: { h1: 'page-title', h2: 'panel-title' },
          quote: 'muted',
          list: { ul: '', ol: '', listitem: '' },
          text: { bold: 'status-DONE' },
        },
        onError: (error) => console.error(error),
        ...(content ? { editorState: content } : {}),
        nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode],
      }}
    >
      <div className="field">
        <div className="lexical-host">
          <RichTextPlugin
            contentEditable={<ContentEditable className="lexical-input" />}
            placeholder={<div className="lexical-placeholder">{placeholder}</div>}
            ErrorBoundary={LexicalErrorBoundary}
          />
          <HistoryPlugin />
          <OnChangePlugin onChange={(state) => onChange(serialize(state))} />
        </div>
      </div>
    </LexicalComposer>
  );
}
