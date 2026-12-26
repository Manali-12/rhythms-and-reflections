import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import {
  mediaPaletteColors,
  useSaveSetting,
  useSettings,
  type HubCustomWidget,
  type HubWidgetKind,
  type MediaShelfKind,
} from '../../api/settings';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Button, Input } from '../../components/ui';
import { compressPhoto } from '../../lib/image';
import type { Book } from '../month/Bookshelf';
import { useMediaShelves } from '../media/useMediaShelves';

function newId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}`;
}

const KIND_META: { id: HubWidgetKind; label: string; emoji: string; blurb: string }[] = [
  { id: 'photo', label: 'Photo', emoji: '🖼️', blurb: 'Gallery picks or uploads' },
  { id: 'reading', label: 'Reading list', emoji: '📚', blurb: 'Books from Library shelves' },
  { id: 'playlist', label: 'Playlist', emoji: '🎧', blurb: 'Songs from your Playlist shelf' },
  { id: 'movies', label: 'Movies', emoji: '🎬', blurb: 'Films from your Movies shelf' },
  { id: 'series', label: 'Series', emoji: '📺', blurb: 'Shows from your Series shelf' },
  { id: 'mediaBooks', label: 'Shelf books', emoji: '📖', blurb: 'Books from Media Shelves' },
  { id: 'suggestions', label: 'Suggestions', emoji: '✨', blurb: 'Prompts and next-up ideas' },
  { id: 'note', label: 'Note / checklist', emoji: '📝', blurb: 'Freeform title + items' },
];

const MEDIA_KIND_MAP: Partial<Record<HubWidgetKind, MediaShelfKind>> = {
  playlist: 'playlist',
  movies: 'movies',
  series: 'series',
  mediaBooks: 'books',
};

const STARTER_SUGGESTIONS = [
  'Take a short walk without your phone',
  'Write one sentence you’re grateful for',
  'Clear one small clutter spot',
  'Drink a full glass of water',
  'Text someone you care about',
];

export function CustomHubWidgets() {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const widgets = useMemo(
    () => [...(settings?.hubCustomWidgets ?? [])].sort((a, b) => a.order - b.order),
    [settings?.hubCustomWidgets],
  );
  const [composer, setComposer] = useState(false);

  const persist = (next: HubCustomWidget[], msg?: string) => {
    save.mutate(
      { key: 'hubCustomWidgets', value: next },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save widgets'),
      },
    );
  };

  const add = (kind: HubWidgetKind) => {
    const meta = KIND_META.find((k) => k.id === kind)!;
    const w: HubCustomWidget = {
      id: newId('hw'),
      kind,
      title: meta.label,
      order: widgets.length,
      size: 1,
      photos: kind === 'photo' ? [] : undefined,
      suggestions:
        kind === 'suggestions'
          ? STARTER_SUGGESTIONS.slice(0, 3).map((text) => ({ id: newId('s'), text }))
          : undefined,
      noteItems: kind === 'note' ? [{ id: newId('n'), text: '', done: false }] : undefined,
      noteBody: kind === 'note' ? '' : undefined,
    };
    persist([...widgets, w], `${meta.label} widget added`);
    setComposer(false);
  };

  const patch = (id: string, upd: Partial<HubCustomWidget>) => {
    persist(widgets.map((w) => (w.id === id ? { ...w, ...upd } : w)));
  };

  const remove = (id: string) => persist(widgets.filter((w) => w.id !== id), 'Widget removed');

  const move = (id: string, dir: -1 | 1) => {
    const idx = widgets.findIndex((w) => w.id === id);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= widgets.length) return;
    const next = [...widgets];
    [next[idx], next[j]] = [next[j], next[idx]];
    persist(next.map((w, i) => ({ ...w, order: i })));
  };

  return (
    <div className="hub-custom-wrap">
      <div className="hub-custom-head">
        <h2 className="hub-custom-title">
          Your widgets
          <InfoTooltip content="Add photo, reading, playlist, movies, series, shelf books, suggestions, or notes. Rename, reorder, resize, or remove — saved with your settings." />
        </h2>
        <Button size="sm" variant="ghost" onClick={() => setComposer((v) => !v)}>
          {composer ? 'Close' : '+ Add widget'}
        </Button>
      </div>

      {composer && (
        <div className="hub-widget-kinds" role="list">
          {KIND_META.map((k) => (
            <button key={k.id} type="button" className="hub-widget-kind" onClick={() => add(k.id)}>
              <span className="hub-widget-kind-emoji">{k.emoji}</span>
              <span className="hub-widget-kind-name">{k.label}</span>
              <span className="muted" style={{ fontSize: 12 }}>
                {k.blurb}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="hub-custom-grid">
        {widgets.map((w, i) => (
          <WidgetCard
            key={w.id}
            widget={w}
            canUp={i > 0}
            canDown={i < widgets.length - 1}
            onPatch={(upd) => patch(w.id, upd)}
            onRemove={() => remove(w.id)}
            onMove={(d) => move(w.id, d)}
          />
        ))}
      </div>
    </div>
  );
}

function WidgetCard({
  widget,
  canUp,
  canDown,
  onPatch,
  onRemove,
  onMove,
}: {
  widget: HubCustomWidget;
  canUp: boolean;
  canDown: boolean;
  onPatch: (upd: Partial<HubCustomWidget>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const meta = KIND_META.find((k) => k.id === widget.kind);
  return (
    <section className={`bento-card hub-widget hub-widget-size-${widget.size}`}>
      <div className="bento-head">
        <h2 className="bento-title">
          <span aria-hidden="true">{meta?.emoji}</span>
          <input
            className="hub-widget-title"
            value={widget.title}
            aria-label="Widget title"
            onChange={(e) => onPatch({ title: e.target.value })}
          />
        </h2>
        <div className="hub-widget-tools">
          <button type="button" className="ui-icon-btn" disabled={!canUp} aria-label="Move up" onClick={() => onMove(-1)}>
            ▲
          </button>
          <button type="button" className="ui-icon-btn" disabled={!canDown} aria-label="Move down" onClick={() => onMove(1)}>
            ▼
          </button>
          <button
            type="button"
            className="ui-icon-btn"
            aria-label={widget.size === 1 ? 'Widen' : 'Narrow'}
            title={widget.size === 1 ? 'Full width' : 'Half width'}
            onClick={() => onPatch({ size: widget.size === 1 ? 2 : 1 })}
          >
            {widget.size === 1 ? '▭' : '▫'}
          </button>
          <button type="button" className="ui-icon-btn danger" aria-label="Remove widget" onClick={onRemove}>
            ✕
          </button>
        </div>
      </div>
      {widget.kind === 'photo' && <PhotoBody widget={widget} onPatch={onPatch} />}
      {widget.kind === 'reading' && <ReadingBody />}
      {(widget.kind === 'playlist' ||
        widget.kind === 'movies' ||
        widget.kind === 'series' ||
        widget.kind === 'mediaBooks') && <MediaShelfBody kind={widget.kind} />}
      {widget.kind === 'suggestions' && <SuggestionsBody widget={widget} onPatch={onPatch} />}
      {widget.kind === 'note' && <NoteBody widget={widget} onPatch={onPatch} />}
    </section>
  );
}

function MediaShelfBody({ kind }: { kind: HubWidgetKind }) {
  const shelfKind = MEDIA_KIND_MAP[kind] ?? 'playlist';
  const { shelves } = useMediaShelves();
  const shelf = shelves.find((s) => s.kind === shelfKind);
  const items = (shelf?.items ?? []).slice(0, 5);
  const href = `/media?shelf=${shelfKind}`;

  if (!shelf || items.length === 0) {
    return (
      <div className="empty-note">
        Nothing on this shelf yet.{' '}
        <Link to={href}>Open {shelf?.title ?? 'Playlist'}</Link>
      </div>
    );
  }

  return (
    <div className="milestone-list">
      {items.map((it) => {
        const c = mediaPaletteColors(it.color);
        return (
          <div className="widget-row" key={it.id}>
            <span
              className="hub-media-dot"
              aria-hidden="true"
              style={{ background: c.bg, color: c.fg }}
            />
            <span className="widget-row-title">
              {it.title}
              {it.subtitle ? <span className="muted"> · {it.subtitle}</span> : null}
            </span>
            {it.url ? (
              <a href={it.url} target="_blank" rel="noreferrer" className="bento-link" style={{ flex: '0 0 auto' }}>
                Open
              </a>
            ) : null}
          </div>
        );
      })}
      <Link className="bento-link" to={href}>
        {shelf.emoji} {shelf.title} <Icon name="chevron-right" size={13} strokeWidth={2.4} />
      </Link>
    </div>
  );
}

function PhotoBody({ widget, onPatch }: { widget: HubCustomWidget; onPatch: (u: Partial<HubCustomWidget>) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const photos = widget.photos ?? [];

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const urls = await Promise.all(Array.from(files).slice(0, 4).map((f) => compressPhoto(f, 900, 0.78)));
      onPatch({
        photos: [...photos, ...urls.map((dataUrl) => ({ id: newId('ph'), dataUrl }))].slice(0, 6),
      });
    } catch {
      toast.error('Could not add photo');
    }
  };

  return (
    <div className="hub-photo-body">
      <div className="hub-photo-grid">
        {photos.map((p) => (
          <div key={p.id} className="hub-photo-thumb">
            <img src={p.dataUrl} alt="" />
            <button
              type="button"
              className="hub-photo-del"
              aria-label="Remove photo"
              onClick={() => onPatch({ photos: photos.filter((x) => x.id !== p.id) })}
            >
              ✕
            </button>
          </div>
        ))}
        {photos.length < 6 && (
          <button type="button" className="hub-photo-add" onClick={() => fileRef.current?.click()}>
            + Photo
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
      <Link className="bento-link" to="/gallery">
        Open Gallery <Icon name="chevron-right" size={13} strokeWidth={2.4} />
      </Link>
    </div>
  );
}

function ReadingBody() {
  const { data: books = [] } = useQuery<Book[]>({ queryKey: ['books'], queryFn: () => api.get('/books') });
  const list = useMemo(() => {
    const reading = books.filter((b) => b.status === 'READING');
    const want = books.filter((b) => b.status === 'TO_READ');
    return [...reading, ...want].slice(0, 5);
  }, [books]);

  if (list.length === 0) {
    return (
      <div className="empty-note">
        No books yet — add some in Library → Books.{' '}
        <Link to="/gallery?tab=books">Open books</Link>
      </div>
    );
  }

  return (
    <div className="milestone-list">
      {list.map((b) => {
        const pct =
          b.progressTotal && b.progressCurrent != null
            ? Math.round((b.progressCurrent / b.progressTotal) * 100)
            : null;
        return (
          <div className="widget-row" key={b.id}>
            <span aria-hidden="true">{b.status === 'READING' ? '📚' : '📖'}</span>
            <span className="widget-row-title">
              {b.title}
              {b.author ? <span className="muted"> · {b.author}</span> : null}
            </span>
            {pct != null && <span className="tabular-nums muted" style={{ fontSize: 12 }}>{pct}%</span>}
          </div>
        );
      })}
      <Link className="bento-link" to="/gallery?tab=books">
        Library → Books <Icon name="chevron-right" size={13} strokeWidth={2.4} />
      </Link>
    </div>
  );
}

function SuggestionsBody({ widget, onPatch }: { widget: HubCustomWidget; onPatch: (u: Partial<HubCustomWidget>) => void }) {
  const items = widget.suggestions ?? [];
  const refresh = () => {
    const pool = [...STARTER_SUGGESTIONS].sort(() => Math.random() - 0.5).slice(0, 3);
    onPatch({ suggestions: pool.map((text) => ({ id: newId('s'), text })) });
  };

  return (
    <div className="hub-suggest">
      {items.map((s) => (
        <div key={s.id} className={`hub-suggest-row ${s.pinned ? 'pinned' : ''}`}>
          <span className="hub-suggest-text">{s.text}</span>
          <button
            type="button"
            className="ui-icon-btn"
            aria-label={s.pinned ? 'Unpin' : 'Pin'}
            onClick={() =>
              onPatch({
                suggestions: items.map((x) => (x.id === s.id ? { ...x, pinned: !x.pinned } : x)),
              })
            }
          >
            {s.pinned ? '📌' : '○'}
          </button>
          <button
            type="button"
            className="ui-icon-btn"
            aria-label="Dismiss"
            onClick={() => onPatch({ suggestions: items.filter((x) => x.id !== s.id) })}
          >
            ✕
          </button>
        </div>
      ))}
      <div className="hub-suggest-actions">
        <button type="button" className="ui-add-btn" onClick={refresh}>
          ↻ Refresh
        </button>
        <button
          type="button"
          className="ui-add-btn"
          onClick={() =>
            onPatch({
              suggestions: [...items, { id: newId('s'), text: 'New idea…' }],
            })
          }
        >
          + Idea
        </button>
      </div>
    </div>
  );
}

function NoteBody({ widget, onPatch }: { widget: HubCustomWidget; onPatch: (u: Partial<HubCustomWidget>) => void }) {
  const items = widget.noteItems ?? [];
  return (
    <div className="hub-note">
      <Input
        value={widget.noteBody ?? ''}
        placeholder="A short note…"
        onChange={(e) => onPatch({ noteBody: e.target.value })}
      />
      <div className="custom-check-list" style={{ marginTop: 8 }}>
        {items.map((it) => (
          <div key={it.id} className={`custom-check-row ${it.done ? 'done' : ''}`}>
            <button
              type="button"
              className={`todo-check ${it.done ? 'done' : ''}`}
              aria-pressed={Boolean(it.done)}
              onClick={() =>
                onPatch({
                  noteItems: items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)),
                })
              }
            >
              {it.done ? '✓' : ''}
            </button>
            <Input
              className="todo-title"
              value={it.text}
              placeholder="Item…"
              onChange={(e) =>
                onPatch({
                  noteItems: items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)),
                })
              }
            />
          </div>
        ))}
      </div>
      <button
        type="button"
        className="ui-add-btn"
        style={{ marginTop: 8 }}
        onClick={() => onPatch({ noteItems: [...items, { id: newId('n'), text: '', done: false }] })}
      >
        + Item
      </button>
    </div>
  );
}
