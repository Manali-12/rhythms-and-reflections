import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TopBar } from '../../components/TopBar';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Button, Input } from '../../components/ui';
import {
  MEDIA_PALETTE,
  mediaPaletteColors,
  type MediaShelf,
  type MediaShelfItem,
} from '../../api/settings';
import { useMediaShelves } from './useMediaShelves';

function looksLikeUrl(value: string) {
  return /^https?:\/\//i.test(value.trim());
}

function ItemForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<MediaShelfItem>;
  onSave: (draft: Partial<MediaShelfItem>) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [status, setStatus] = useState(initial?.status ?? '');
  const [color, setColor] = useState(initial?.color || 'butter');
  const [rating, setRating] = useState(initial?.rating != null ? String(initial.rating) : '');

  return (
    <div className="media-item-form">
      <Input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title or song name"
        aria-label="Title"
      />
      <Input
        value={subtitle}
        onChange={(e) => setSubtitle(e.target.value)}
        placeholder="Artist / creator (optional)"
        aria-label="Subtitle"
      />
      <Input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="URL link (optional) — or leave blank for a typed title"
        aria-label="URL"
      />
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (optional)"
        aria-label="Note"
      />
      <div className="media-form-row">
        <Input
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          placeholder="Status tag"
          aria-label="Status"
        />
        <Input
          type="number"
          min={0}
          max={5}
          step={0.5}
          tabular
          value={rating}
          onChange={(e) => setRating(e.target.value)}
          placeholder="Rating"
          aria-label="Rating"
        />
      </div>
      <div className="media-palette" role="group" aria-label="Colour">
        {MEDIA_PALETTE.map((p) => {
          const c = mediaPaletteColors(p.id);
          return (
            <button
              key={p.id}
              type="button"
              className={`media-swatch ${color === p.id ? 'active' : ''}`}
              style={{ background: c.bg, color: c.fg } as CSSProperties}
              title={p.label}
              aria-label={p.label}
              aria-pressed={color === p.id}
              onClick={() => setColor(p.id)}
            />
          );
        })}
      </div>
      <div className="media-form-actions">
        <Button
          variant="primary"
          size="sm"
          disabled={!title.trim()}
          onClick={() =>
            onSave({
              title: title.trim(),
              subtitle: subtitle.trim(),
              url: url.trim(),
              note: note.trim(),
              status: status.trim(),
              color,
              rating: rating === '' ? null : Math.max(0, Math.min(5, Number(rating) || 0)),
            })
          }
        >
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function ShelfPanel({
  shelf,
  onPatch,
  onAddItem,
  onPatchItem,
  onRemoveItem,
  onRemoveShelf,
}: {
  shelf: MediaShelf;
  onPatch: (upd: Partial<MediaShelf>, msg?: string) => void;
  onAddItem: (draft: Partial<MediaShelfItem>) => void;
  onPatchItem: (itemId: string, draft: Partial<MediaShelfItem>) => void;
  onRemoveItem: (itemId: string) => void;
  onRemoveShelf?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <section className="panel media-shelf-panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <span className="emoji">{shelf.emoji}</span>
          {shelf.title}
          <InfoTooltip
            content={
              shelf.kind === 'playlist'
                ? 'Add songs by typed name or URL. Colours follow a yellow→blue spectrum with readable contrast in Light and Dark.'
                : 'Title, optional link, colour, status, rating, and notes — pin the shelf or a Today’s pick to the dashboard.'
            }
          />
        </h2>
        <div className="media-shelf-tools">
          <button
            type="button"
            className={`media-pin-btn ${shelf.pinned ? 'on' : ''}`}
            aria-pressed={Boolean(shelf.pinned)}
            onClick={() => onPatch({ pinned: !shelf.pinned }, shelf.pinned ? 'Unpinned from dashboard' : 'Pinned to dashboard')}
          >
            {shelf.pinned ? '📌 Pinned' : 'Pin shelf'}
          </button>
          {shelf.kind === 'custom' && onRemoveShelf && (
            <Button size="sm" variant="ghost" onClick={onRemoveShelf}>
              Delete shelf
            </Button>
          )}
        </div>
      </div>

      {adding ? (
        <ItemForm
          onSave={(draft) => {
            onAddItem(draft);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button size="sm" onClick={() => setAdding(true)}>
          <Icon name="plus" size={14} strokeWidth={2.2} /> Add item
        </Button>
      )}

      <ul className="media-item-list">
        {shelf.items.length === 0 && !adding && (
          <li className="empty-note">Nothing here yet — add a title or paste a link.</li>
        )}
        {shelf.items.map((it) => {
          const c = mediaPaletteColors(it.color);
          const isPick = shelf.todayPickId === it.id;
          if (editingId === it.id) {
            return (
              <li key={it.id} className="media-item-edit">
                <ItemForm
                  initial={it}
                  onSave={(draft) => {
                    onPatchItem(it.id, draft);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              </li>
            );
          }
          return (
            <li key={it.id} className="media-item" style={{ background: c.bg, color: c.fg }}>
              <div className="media-item-main">
                <strong className="media-item-title">{it.title}</strong>
                {it.subtitle ? <span className="media-item-sub">{it.subtitle}</span> : null}
                {it.status ? <span className="media-item-tag">{it.status}</span> : null}
                {it.rating != null ? <span className="media-item-rating tabular-nums">★ {it.rating}</span> : null}
                {it.note ? <p className="media-item-note">{it.note}</p> : null}
              </div>
              <div className="media-item-actions">
                {it.url && looksLikeUrl(it.url) ? (
                  <a href={it.url.trim()} target="_blank" rel="noreferrer" className="media-item-link">
                    <Icon name="play" size={13} strokeWidth={2.4} /> Open
                  </a>
                ) : null}
                <button
                  type="button"
                  className={`media-pick-btn ${isPick ? 'on' : ''}`}
                  aria-pressed={isPick}
                  title={isPick ? 'Clear today’s pick' : 'Set as today’s pick'}
                  onClick={() => {
                    const nextId = isPick ? null : it.id;
                    onPatch(
                      {
                        todayPickId: nextId,
                        pinTodayPick: nextId ? true : shelf.pinTodayPick,
                      },
                      nextId ? 'Today’s pick set' : 'Today’s pick cleared',
                    );
                  }}
                >
                  {isPick ? '★ Pick' : 'Pick'}
                </button>
                <button type="button" className="media-icon-btn" aria-label="Edit" onClick={() => setEditingId(it.id)}>
                  <Icon name="pencil" size={13} />
                </button>
                <button
                  type="button"
                  className="media-icon-btn"
                  aria-label="Delete"
                  onClick={() => onRemoveItem(it.id)}
                >
                  <Icon name="trash" size={13} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {shelf.todayPickId && (
        <label className="media-pin-pick">
          <input
            type="checkbox"
            checked={Boolean(shelf.pinTodayPick)}
            onChange={(e) => onPatch({ pinTodayPick: e.target.checked })}
          />
          Show Today’s pick on Dashboard
        </label>
      )}
    </section>
  );
}

export function MediaShelvesPage() {
  const [params, setParams] = useSearchParams();
  const { shelves, addShelf, removeShelf, patchShelf, addItem, patchItem, removeItem } = useMediaShelves();
  const [newTitle, setNewTitle] = useState('');

  const activeKey = params.get('shelf') || 'playlist';
  const active = useMemo(() => {
    const byKind = shelves.find((s) => s.kind === activeKey);
    if (byKind) return byKind;
    return shelves.find((s) => s.id === activeKey) ?? shelves[0];
  }, [shelves, activeKey]);

  useEffect(() => {
    if (!active) return;
    const key = active.kind === 'custom' ? active.id : active.kind;
    if (params.get('shelf') !== key) {
      const next = new URLSearchParams(params);
      next.set('shelf', key);
      setParams(next, { replace: true });
    }
  }, [active, params, setParams]);

  const select = (shelf: MediaShelf) => {
    const key = shelf.kind === 'custom' ? shelf.id : shelf.kind;
    const next = new URLSearchParams(params);
    next.set('shelf', key);
    setParams(next);
  };

  const createShelf = () => {
    const title = newTitle.trim() || 'New shelf';
    const id = addShelf(title, '📌', 'custom');
    setNewTitle('');
    const next = new URLSearchParams(params);
    next.set('shelf', id);
    setParams(next);
  };

  return (
    <>
      <TopBar title="Playlist" />
      <div className="content">
        <div className="page-header">
          <h1 className="page-title page-title-row">
            Media Shelves
            <InfoTooltip content="Reusable shelves for Playlist, Movies, Series, Books, or anything you add. Items can be a typed name or a URL, with yellow→blue colour tags." />
          </h1>
          <p className="page-sub">Songs, films, shows, books — and custom lists you pin to Today.</p>
        </div>

        <div className="media-tabs" role="tablist" aria-label="Shelves">
          {shelves.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active?.id === s.id}
              className={`media-tab ${active?.id === s.id ? 'active' : ''}`}
              onClick={() => select(s)}
            >
              <span aria-hidden="true">{s.emoji}</span>
              {s.title}
              {s.pinned ? <span className="media-tab-pin" aria-hidden="true">📌</span> : null}
            </button>
          ))}
          <div className="media-new-shelf">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="+ New shelf"
              aria-label="New shelf name"
              onKeyDown={(e) => {
                if (e.key === 'Enter') createShelf();
              }}
            />
            <Button size="sm" variant="primary" onClick={createShelf}>
              Add
            </Button>
          </div>
        </div>

        {active && (
          <ShelfPanel
            shelf={active}
            onPatch={(upd, msg) => patchShelf(active.id, upd, msg)}
            onAddItem={(draft) => addItem(active.id, draft)}
            onPatchItem={(itemId, draft) => patchItem(active.id, itemId, draft)}
            onRemoveItem={(itemId) => removeItem(active.id, itemId)}
            onRemoveShelf={
              active.kind === 'custom'
                ? () => {
                    removeShelf(active.id);
                    setParams({ shelf: 'playlist' });
                  }
                : undefined
            }
          />
        )}
      </div>
    </>
  );
}
