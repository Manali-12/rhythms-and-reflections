import { useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Icon } from '../../components/Icon';

export type BookStatus = 'TO_READ' | 'READING' | 'DONE';
export type Book = {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  progressCurrent: number | null;
  progressTotal: number | null;
  notes: string;
  rating: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  spineColor: string;
  coverColor: string;
  quotes: string;
  takeaways: string;
};

const SHELVES: { id: BookStatus; title: string; emoji: string; tip: string }[] = [
  { id: 'TO_READ', title: 'Reading List', emoji: '📖', tip: 'Books you want to read next. Drag a book here or change its shelf in the book details.' },
  { id: 'READING', title: 'Reading', emoji: '📚', tip: 'Books in progress — add a progress percentage and reading dates in the book details.' },
  { id: 'DONE', title: 'Read', emoji: '✅', tip: 'Finished books — rate them and save quotes, notes and key takeaways.' },
];

const SPINE_COLORS = ['#6f9fd8', '#6fcf97', '#e5989b', '#a78bd9', '#f2c94c', '#eb6b5d', '#56c2c2', '#b0aba2'];
const COVER_COLORS = ['#efe7d8', '#e9eef7', '#e8f2e9', '#f5e8ee', '#f1eafc', '#f8f1e1', '#e5f0f1', '#e9e6e1'];
const modalMotion = { initial: { opacity: 0, scale: 0.97, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.97, y: 8 }, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } };

const isoDay = (v: string | null | undefined) => (v ? v.slice(0, 10) : '');
const pctOf = (b: Book) => {
  if (b.progressTotal && b.progressTotal > 0 && b.progressCurrent != null) {
    return Math.max(0, Math.min(100, Math.round((b.progressCurrent / b.progressTotal) * 100)));
  }
  return 0;
};

/** Deterministic hash so each book keeps a stable spine thickness / height / stripe. */
function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Thickness and height from page count when known, otherwise a stable hash. */
function spineDims(b: Book) {
  const seed = b.progressTotal && b.progressTotal > 0
    ? Math.max(0, Math.min(1000, Math.round(b.progressTotal)))
    : hashOf(`${b.id}${b.title}`);
  const w = 26 + (seed % 19);            // 26–44px
  const h = 108 + ((seed >> 3) % 42);    // 108–150px
  const stripe = (seed >> 6) % 3;        // band placement variation
  return { w, h, stripe };
}

function BookModal({
  book,
  defaultShelf,
  view,
  onSave,
  onDelete,
  onClose,
}: {
  book?: Book;
  defaultShelf: BookStatus;
  view: 'spines' | 'covers';
  onSave: (payload: Record<string, unknown>) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(book?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [status, setStatus] = useState<BookStatus>(book?.status ?? defaultShelf);
  const [rating, setRating] = useState<number | null>(book?.rating ?? null);
  const [startedAt, setStartedAt] = useState(isoDay(book?.startedAt));
  const [finishedAt, setFinishedAt] = useState(isoDay(book?.finishedAt));
  const [progressCurrent, setProgressCurrent] = useState(book?.progressCurrent != null ? String(book.progressCurrent) : '');
  const [progressTotal, setProgressTotal] = useState(book?.progressTotal != null ? String(book.progressTotal) : '');
  const [spineColor, setSpineColor] = useState(book?.spineColor || SPINE_COLORS[0]);
  const [coverColor, setCoverColor] = useState(book?.coverColor || COVER_COLORS[0]);
  const [quotes, setQuotes] = useState(book?.quotes ?? '');
  const [notes, setNotes] = useState(book?.notes ?? '');
  const [takeaways, setTakeaways] = useState(book?.takeaways ?? '');

  const save = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave({
      title: trimmed,
      author: author.trim(),
      status,
      rating,
      startedAt: startedAt || null,
      finishedAt: finishedAt || null,
      progressCurrent: progressCurrent === '' ? null : Math.max(0, Number(progressCurrent) || 0),
      progressTotal: progressTotal === '' ? null : Math.max(0, Number(progressTotal) || 0),
      spineColor,
      coverColor,
      quotes,
      notes,
      takeaways,
    });
  };

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="modal book-modal" {...modalMotion} onClick={(e) => e.stopPropagation()}>
        <div className="book-modal-head">
          <h2 style={{ marginTop: 0 }}>{book ? '📖 Edit book' : '➕ Add a book'}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" size={16} /></button>
        </div>

        <div className="book-modal-preview">
          {view === 'spines' ? (
            <div
              className="book-spine-book modal-spine"
              style={{ '--spine': spineColor, '--cover': coverColor, '--book-w': '38px', '--book-h': '104px', '--stripe': 0 } as CSSProperties}
              aria-hidden="true"
            >
              <span className="spine-bands" />
              <span className="spine-text">
                <span className="spine-title">{title.trim() || 'Untitled'}</span>
                <span className="spine-author">{author.trim() || 'Author'}</span>
              </span>
            </div>
          ) : (
            <div className="book-object" style={{ '--spine': spineColor, '--cover': coverColor } as CSSProperties}>
              <span className="book-spine" aria-hidden="true" />
              <span className="book-face">
                <span className="book-face-title">{title.trim() || 'Untitled'}</span>
                <span className="book-face-author">{author.trim() || 'Author'}</span>
              </span>
            </div>
          )}
          <div className="book-preview-meta">
            <div style={{ fontWeight: 650 }}>{title.trim() || 'New book'}</div>
            <div className="muted" style={{ fontSize: 12 }}>{author.trim() || '—'}</div>
            <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>{SHELVES.find((s) => s.id === status)?.title}</div>
          </div>
        </div>

        <div className="grid-2">
          <div className="field"><label>Title</label><input type="text" autoFocus maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="field"><label>Author</label><input type="text" maxLength={140} value={author} onChange={(e) => setAuthor(e.target.value)} /></div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Shelf</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as BookStatus)}>
              {SHELVES.map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.title}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Rating</label>
            <div className="book-rating" role="group" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  type="button"
                  className={rating != null && v <= rating ? 'on' : ''}
                  aria-label={`${v} star${v > 1 ? 's' : ''}`}
                  aria-pressed={rating === v}
                  onClick={() => setRating(rating === v ? null : v)}
                >★</button>
              ))}
              {rating != null && <button type="button" className="book-rating-clear" onClick={() => setRating(null)}>clear</button>}
            </div>
          </div>
        </div>

        <div className="grid-3">
          <div className="field"><label>Started</label><input type="date" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} /></div>
          <div className="field"><label>Finished</label><input type="date" value={finishedAt} onChange={(e) => setFinishedAt(e.target.value)} /></div>
          <div className="field">
            <label>Progress (current / total)</label>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="number" min={0} placeholder="e.g. 120" value={progressCurrent} onChange={(e) => setProgressCurrent(e.target.value)} />
              <span className="muted">/</span>
              <input type="number" min={0} placeholder="e.g. 300" value={progressTotal} onChange={(e) => setProgressTotal(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="book-swatches">
          <div className="book-swatch-row">
            <span className="muted" style={{ fontSize: 11.5 }}>Spine</span>
            {SPINE_COLORS.map((c) => (
              <button key={c} type="button" className={`swatch ${spineColor === c ? 'active' : ''}`} style={{ background: c }} aria-label={`Spine colour ${c}`} onClick={() => setSpineColor(c)} />
            ))}
          </div>
          <div className="book-swatch-row">
            <span className="muted" style={{ fontSize: 11.5 }}>Cover</span>
            {COVER_COLORS.map((c) => (
              <button key={c} type="button" className={`swatch ${coverColor === c ? 'active' : ''}`} style={{ background: c }} aria-label={`Cover colour ${c}`} onClick={() => setCoverColor(c)} />
            ))}
          </div>
        </div>

        <div className="field"><label>Quotes <span className="muted" style={{ fontWeight: 400 }}>(one per line)</span></label>
          <textarea rows={3} value={quotes} onChange={(e) => setQuotes(e.target.value)} placeholder="A line worth keeping…" />
        </div>
        <div className="field"><label>Key takeaways <span className="muted" style={{ fontWeight: 400 }}>(one per line)</span></label>
          <textarea rows={3} value={takeaways} onChange={(e) => setTakeaways(e.target.value)} placeholder="What stayed with you…" />
        </div>
        <div className="field"><label>Notes</label>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Thoughts, where you read it, who recommended it…" />
        </div>

        <div className="book-modal-foot">
          <div>
            {book && onDelete && (
              <button type="button" className="btn" onClick={onDelete} style={{ color: '#b0525f' }}>🗑 Delete</button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save} disabled={!title.trim()}>{book ? 'Save changes' : 'Add book'}</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Visual three-shelf bookcase for Month → Library → Books. */
export function Bookshelf() {
  const qc = useQueryClient();
  const { data: books = [] } = useQuery<Book[]>({ queryKey: ['books'], queryFn: () => api.get('/books') });
  const [editing, setEditing] = useState<Book | null>(null);
  const [creating, setCreating] = useState(false);
  const [activeShelf, setActiveShelf] = useState<BookStatus>('TO_READ');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overShelf, setOverShelf] = useState<BookStatus | null>(null);
  const [view, setView] = useState<'spines' | 'covers'>(() =>
    localStorage.getItem('rr-books-view') === 'covers' ? 'covers' : 'spines',
  );
  const setBooksView = (next: 'spines' | 'covers') => {
    setView(next);
    localStorage.setItem('rr-books-view', next);
  };

  const invalidate = () => qc.invalidateQueries({ queryKey: ['books'] });
  const save = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: Record<string, unknown> }) =>
      id ? api.patch(`/books/${id}`, payload) : api.post('/books', { ...payload, status: payload.status ?? activeShelf }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      setCreating(false);
      toast.success('Book saved 📚');
    },
    onError: () => toast.error('Could not save book'),
  });
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: BookStatus }) => api.patch(`/books/${id}`, { status }),
    onSuccess: invalidate,
    onError: () => { toast.error('Could not move book'); invalidate(); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/books/${id}`),
    onSuccess: () => { invalidate(); setEditing(null); toast('Book removed'); },
    onError: () => toast.error('Could not delete book'),
  });

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title"><span className="emoji"><Icon name="book" size={15} strokeWidth={2.2} /></span> Books / Library <InfoTooltip content="Drag a book between shelves, or click it to edit its details, rating, quotes and notes." /></h2>
        </div>
        <div className="bookshelf-tools">
          <div className="density-switch" role="group" aria-label="Book display">
            <button type="button" className={view === 'spines' ? 'active' : ''} aria-pressed={view === 'spines'} onClick={() => setBooksView('spines')}>Spines</button>
            <button type="button" className={view === 'covers' ? 'active' : ''} aria-pressed={view === 'covers'} onClick={() => setBooksView('covers')}>Covers</button>
          </div>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>＋ Add book</button>
        </div>
      </div>

      <div className="bookcase">
        {SHELVES.map((shelf) => {
          const onShelf = books.filter((b) => b.status === shelf.id);
          const avgProgress = shelf.id === 'READING' && onShelf.length
            ? Math.round(onShelf.reduce((a, b) => a + pctOf(b), 0) / onShelf.length)
            : null;
          return (
            <div
              key={shelf.id}
              className={`bookshelf ${overShelf === shelf.id ? 'over' : ''} ${activeShelf === shelf.id ? 'selected' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setOverShelf(shelf.id);
              }}
              onDragLeave={() => setOverShelf((s) => (s === shelf.id ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                const id = dragId || e.dataTransfer.getData('text/plain');
                setDragId(null);
                setOverShelf(null);
                if (id) move.mutate({ id, status: shelf.id });
              }}
              onClick={() => setActiveShelf(shelf.id)}
            >
              <div className="bookshelf-head">
                <h3 className="bookshelf-title"><span className="emoji">{shelf.emoji}</span> {shelf.title} <InfoTooltip content={shelf.tip} /></h3>
                <div className="bookshelf-meta">
                  {avgProgress != null && <span className="bookshelf-progress">{avgProgress}% avg</span>}
                  <span className="bookshelf-count">{onShelf.length} {onShelf.length === 1 ? 'book' : 'books'}</span>
                  <button
                    type="button"
                    className="bookshelf-add"
                    aria-label={`Add a book to ${shelf.title}`}
                    title={`Add to ${shelf.title}`}
                    onClick={(e) => { e.stopPropagation(); setActiveShelf(shelf.id); setCreating(true); }}
                  >＋</button>
                </div>
              </div>
              <div className={`bookshelf-row ${view}`}>
                {onShelf.map((b) => {
                  const progress = shelf.id === 'READING' ? pctOf(b) : null;
                  const dims = spineDims(b);
                  const dragProps = {
                    draggable: true,
                    onDragStart: (e: React.DragEvent) => {
                      e.dataTransfer.setData('text/plain', b.id);
                      e.dataTransfer.effectAllowed = 'move';
                      setDragId(b.id);
                    },
                    onDragEnd: () => { setDragId(null); setOverShelf(null); },
                    onClick: () => setEditing(b),
                  };
                  if (view === 'spines') {
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`book-spine-book ${dragId === b.id ? 'dragging' : ''}`}
                        style={{
                          '--spine': b.spineColor || SPINE_COLORS[0],
                          '--cover': b.coverColor || COVER_COLORS[0],
                          '--book-w': `${dims.w}px`,
                          '--book-h': `${dims.h}px`,
                          '--stripe': dims.stripe,
                        } as CSSProperties}
                        title={`${b.title}${b.author ? ` · ${b.author}` : ''} — click to edit, drag to another shelf`}
                        {...dragProps}
                      >
                        <span className="spine-bands" aria-hidden="true" />
                        <span className="spine-text">
                          <span className="spine-title">{b.title}</span>
                          {b.author && <span className="spine-author">{b.author}</span>}
                        </span>
                        <span className="spine-preview" aria-hidden="true">
                          <span className="spine-preview-cover" style={{ background: b.coverColor || COVER_COLORS[0] }}>
                            <span className="spine-preview-title">{b.title}</span>
                            <span className="spine-preview-author">{b.author || '—'}</span>
                          </span>
                          <span className="spine-preview-meta">
                            <strong>{b.title}</strong>
                            <span className="muted">{b.author || '—'}</span>
                            <span className="spine-preview-tags">
                              {b.rating != null && <span>{'★'.repeat(b.rating)}</span>}
                              {progress != null && progress > 0 && <span>{progress}%</span>}
                            </span>
                            {b.quotes && <span className="spine-preview-quote">“{b.quotes.split(/\r?\n/)[0].slice(0, 90)}”</span>}
                          </span>
                        </span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`book-object ${dragId === b.id ? 'dragging' : ''}`}
                      style={{ '--spine': b.spineColor || SPINE_COLORS[0], '--cover': b.coverColor || COVER_COLORS[0] } as CSSProperties}
                      title={`${b.title}${b.author ? ` · ${b.author}` : ''} — click to edit, drag to another shelf`}
                      {...dragProps}
                    >
                      <span className="book-spine" aria-hidden="true" />
                      <span className="book-face">
                        <span className="book-face-title">{b.title}</span>
                        <span className="book-face-author">{b.author || '—'}</span>
                        {b.rating != null && <span className="book-face-rating">{'★'.repeat(b.rating)}</span>}
                        {progress != null && progress > 0 && <span className="book-face-progress">{progress}%</span>}
                      </span>
                    </button>
                  );
                })}
                {onShelf.length === 0 && <span className="bookshelf-empty">Drop a book here or press ＋</span>}
              </div>
              <div className="bookshelf-ledge" aria-hidden="true" />
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {editing && (
          <BookModal
            key={`edit-${editing.id}`}
            book={editing}
            defaultShelf={editing.status}
            view={view}
            onSave={(payload) => save.mutate({ id: editing.id, payload })}
            onDelete={() => remove.mutate(editing.id)}
            onClose={() => setEditing(null)}
          />
        )}
        {creating && (
          <BookModal
            key="create"
            defaultShelf={activeShelf}
            view={view}
            onSave={(payload) => save.mutate({ payload })}
            onClose={() => setCreating(false)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
