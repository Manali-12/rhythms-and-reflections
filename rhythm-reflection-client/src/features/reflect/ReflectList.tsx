import { useState } from 'react';
import { parseISODate } from '../../api/dates';
import { RichTextarea } from '../../components/RichTextarea';
import { renderRich } from '../../lib/rich';

/** One row in a Reflect list — either your own item or one rolled up from a smaller horizon. */
export type ReflectItem = {
  text: string;
  key: string;
  /** Pre-formatted tag (e.g. `🌙 Dec 2026`); when absent, falls back to `weekStart`. */
  tag?: string;
  /** Week start date (`YYYY-MM-DD`) used when no `tag` is given. */
  weekStart?: string;
};

const WEEK_OF = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/** Split a free-text review field into one list item per non-empty line. */
export function splitList(text?: string | null): string[] {
  return (text || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:#{1,6}\s+|[-*•·]\s*)/, '').trim())
    .filter(Boolean);
}

/** Coerce a stored JSON value into a clean string array. */
export function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : [];
}

/**
 * A list of reflective items with add/remove, plus a `＋` button on items
 * rolled up from a smaller horizon (weeks → months → years) that copies
 * them into your own list. Used on Month and Year pages.
 */
export function ReflectList({
  placeholder,
  items,
  weekItems,
  onAdd,
  onRemove,
  onKeep,
  emptyText,
}: {
  placeholder: string;
  items: string[];
  weekItems: ReflectItem[];
  onAdd: (text: string) => void;
  onRemove: (index: number) => void;
  onKeep: (text: string) => void;
  emptyText: string;
}) {
  const [draft, setDraft] = useState('');
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft('');
  };

  const tagFor = (item: ReflectItem) => {
    if (item.tag) return item.tag;
    if (item.weekStart) return `🗓️ Week of ${WEEK_OF.format(parseISODate(item.weekStart))}`;
    return 'From a review';
  };

  return (
    <>
      <div className="reflect-list">
        {weekItems.map((item) => {
          const kept = items.includes(item.text);
          return (
            <div className="reflect-item from-week" key={item.key}>
              <span className="reflect-tag">{tagFor(item)}</span>
              <span className="reflect-text">{renderRich(item.text)}</span>
              <button
                type="button"
                className={`reflect-keep ${kept ? 'kept' : ''}`}
                disabled={kept}
                aria-label={kept ? 'Already in your list' : 'Also add to my list'}
                title={kept ? 'Already in your list' : 'Also keep this in my list'}
                onClick={() => onKeep(item.text)}
              >
                {kept ? '✓' : '＋'}
              </button>
            </div>
          );
        })}
        {items.map((text, index) => (
          <div className="reflect-item own" key={`own-${index}-${text}`}>
            <span className="reflect-text">{renderRich(text)}</span>
            <button
              type="button"
              className="todo-delete"
              aria-label={`Remove "${text}" from my list`}
              onClick={() => onRemove(index)}
            >
              ✕
            </button>
          </div>
        ))}
        {weekItems.length === 0 && items.length === 0 && <div className="empty-note">{emptyText}</div>}
      </div>
      <div className="todo-add" style={{ marginTop: 10, marginBottom: 0 }}>
        <RichTextarea
          singleLine
          value={draft}
          ariaLabel={placeholder}
          onChange={setDraft}
          onEnter={submit}
          placeholder={placeholder}
        />
        <button type="button" className="btn btn-primary btn-small" onClick={submit} disabled={!draft.trim()}>
          + Add
        </button>
      </div>
    </>
  );
}
