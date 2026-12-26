import { InfoTooltip } from '../../components/InfoTooltip';
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { RichTextarea } from '../../components/RichTextarea';
import { EmojiPicker } from '../../components/EmojiPicker';
import { renderRich } from '../../lib/rich';
import { compressPhoto } from '../../lib/image';

/* ------------------------------------------------------------------ types */

export type LibraryKind = 'TEXT' | 'PHOTO' | 'BOTH';
export type LibraryEntry = { id: string; title: string; text: string; photo: string | null; createdAt: string };
export type Library = { id: string; name: string; emoji: string; kind: LibraryKind; entries: LibraryEntry[] };

const KIND_CHOICES: { id: LibraryKind; emoji: string; label: string; hint: string }[] = [
  { id: 'TEXT', emoji: '✍️', label: 'Text', hint: 'quotes, notes, lists' },
  { id: 'PHOTO', emoji: '📷', label: 'Photos', hint: 'images with captions' },
  { id: 'BOTH', emoji: '📷✍️', label: 'Both', hint: 'a bit of each' },
];

const modalMotion = {
  initial: { opacity: 0, scale: 0.96, y: 12 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: 8 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

/* ------------------------------------------------------------------ tab shell */

/**
 * 📚 Month → Library: a chip switcher for ALL libraries — the two built-ins
 * (Books, Photo memories — passed in as nodes so their state stays in
 * MonthPage) plus every user-created library, and “＋ New library”.
 */
export function LibraryTab({ books, photos }: { books: ReactNode; photos: ReactNode }) {
  const [sel, setSel] = useState<string>('books'); // 'books' | 'photos' | library id
  const [formOpen, setFormOpen] = useState(false);

  const { data: libraries = [] } = useQuery<Library[]>({
    queryKey: ['libraries'],
    queryFn: () => api.get<Library[]>('/libraries'),
  });

  const active = libraries.find((l) => l.id === sel);

  const chip = (id: string, label: string, on: boolean, key?: string) => (
    <button
      key={key ?? id}
      type="button"
      className={`lib-chip ${on ? 'on' : ''}`}
      aria-pressed={on}
      onClick={() => setSel(id)}
    >
      {label}
    </button>
  );

  return (
    <div className="stack">
      <div className="lib-chips" role="group" aria-label="Choose a library">
        {chip('books', '📚 Books', sel === 'books')}
        {chip('photos', '📸 Photos', sel === 'photos')}
        {libraries.map((l) => chip(l.id, `${l.emoji} ${l.name}`, sel === l.id))}
        <button type="button" className="lib-chip lib-chip-new" onClick={() => setFormOpen(true)}>
          ＋ New library
        </button>
      </div>

      {sel === 'books' && books}
      {sel === 'photos' && photos}
      {active && <CustomLibrary lib={active} onDeleted={() => setSel('books')} />}
      {!active && sel !== 'books' && sel !== 'photos' && (
        <div className="empty-note">📁 That library was deleted — pick another one above.</div>
      )}

      {formOpen && <LibraryFormModal onClose={() => setFormOpen(false)} onSaved={(lib) => { setSel(lib.id); }} />}
    </div>
  );
}

/* ------------------------------------------------------------------ custom library */

function CustomLibrary({ lib, onDeleted }: { lib: Library; onDeleted: () => void }) {
  const qc = useQueryClient();
  const [entryOpen, setEntryOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const removeLibrary = useMutation({
    mutationFn: () => api.del(`/libraries/${lib.id}`),
    onSuccess: () => {
      toast.success(`“${lib.name}” deleted`);
      qc.invalidateQueries({ queryKey: ['libraries'] });
      onDeleted();
    },
    onError: () => toast.error('Could not delete the library'),
  });

  const removeEntry = useMutation({
    mutationFn: (entryId: string) => api.del(`/libraries/entries/${entryId}`),
    onSuccess: () => {
      toast.success('Entry removed');
      setViewIdx(null);
      qc.invalidateQueries({ queryKey: ['libraries'] });
    },
    onError: () => toast.error('Could not remove the entry'),
  });

  const viewing = viewIdx != null ? lib.entries[viewIdx] ?? null : null;
  const kindLabel = KIND_CHOICES.find((k) => k.id === lib.kind)?.label ?? '';

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title"><span className="emoji">{lib.emoji}</span> {lib.name} <InfoTooltip content="Autosaved to your account." /></h2>
          <span className="muted" style={{ fontSize: 12 }}>{kindLabel} · {lib.entries.length} {lib.entries.length === 1 ? 'entry' : 'entries'}</span>
        </div>
        <span style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={() => setEditOpen(true)}>✏️ Edit</button>
          <button
            type="button"
            className="btn"
            onClick={() => (confirmDelete ? removeLibrary.mutate() : setConfirmDelete(true))}
            style={confirmDelete ? { color: 'var(--danger, #c0392b)' } : undefined}
          >
            {confirmDelete ? 'Sure? Delete' : '🗑 Delete'}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setEntryOpen(true)}>＋ Add entry</button>
        </span>
      </div>

      {lib.entries.length === 0 ? (
        <div className="empty-note">🌱 Nothing here yet — press “＋ Add entry” to fill this library.</div>
      ) : (
        <div className="grid-3">
          {lib.entries.map((e, i) => (
            <button type="button" key={e.id} className="lib-entry" onClick={() => setViewIdx(i)}>
              {e.photo && <img src={e.photo} alt="" className="lib-entry-photo" />}
              <span className="lib-entry-body">
                {e.title && <span className="lib-entry-title">{e.title}</span>}
                {e.text && <span className="lib-entry-text">{renderRich(e.text)}</span>}
                {!e.title && !e.text && <span className="muted" style={{ fontSize: 12 }}>📷 Tap to view</span>}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* entry lightbox */}
      {viewing && (
        <div className="modal-backdrop" role="presentation" onClick={() => setViewIdx(null)}>
          <div className="modal" role="dialog" aria-label={viewing.title || 'Library entry'} onClick={(e) => e.stopPropagation()}>
            {viewing.photo && <img src={viewing.photo} alt="" style={{ width: '100%', borderRadius: 12, display: 'block' }} />}
            {viewing.title && <h3 style={{ margin: '12px 0 4px' }}>{viewing.title}</h3>}
            {viewing.text && <div className="lib-entry-text">{renderRich(viewing.text)}</div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 14 }}>
              <button
                type="button"
                className="btn"
                onClick={() => removeEntry.mutate(viewing.id)}
                disabled={removeEntry.isPending}
              >
                🗑 Remove
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setViewIdx(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {entryOpen && <EntryModal lib={lib} onClose={() => setEntryOpen(false)} />}
      {editOpen && <LibraryFormModal library={lib} onClose={() => setEditOpen(false)} />}
    </section>
  );
}

/* ------------------------------------------------------------------ entry modal */

function EntryModal({ lib, onClose }: { lib: Library; onClose: () => void }) {
  const qc = useQueryClient();
  const wantsText = lib.kind !== 'PHOTO';
  const wantsPhoto = lib.kind !== 'TEXT';

  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhoto(await compressPhoto(file, 1200, 0.78));
    } catch {
      toast.error('Could not read that image');
    }
  };

  const save = async () => {
    if (busy) return;
    if (!title.trim() && !text.trim() && !photo) {
      toast.error('Add a title, some text or a photo first');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/libraries/${lib.id}/entries`, { title: title.trim(), text: text.trim(), photo });
      qc.invalidateQueries({ queryKey: ['libraries'] });
      toast.success('Entry added');
      onClose();
    } catch {
      toast.error('Could not save the entry');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div className="modal" {...modalMotion} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Add entry to ${lib.name}`}>
          <h2 style={{ marginTop: 0 }}>{lib.emoji} New entry</h2>

          <div className="field">
            <label htmlFor="entry-title">Title (optional)</label>
            <input id="entry-title" type="text" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What’s this about?" />
          </div>

          {wantsText && (
            <div className="field">
              <label>{wantsPhoto ? 'Text (optional)' : 'Text'}</label>
              <RichTextarea value={text} onChange={setText} placeholder="Write it down…" ariaLabel="Entry text" />
            </div>
          )}

          {wantsPhoto && (
            <div className="field">
              <label>{wantsText ? 'Photo (optional)' : 'Photo'}</label>
              <input type="file" accept="image/*" onChange={onPick} />
              {photo && (
                <div style={{ position: 'relative', marginTop: 8 }}>
                  <img src={photo} alt="" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 12, display: 'block' }} />
                  <button
                    type="button"
                    className="btn"
                    style={{ position: 'absolute', top: 8, right: 8 }}
                    onClick={() => setPhoto(null)}
                  >
                    🗑
                  </button>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Add entry'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ library form */

/** ➕ New library / ✏️ edit library — name, emoji and the entry type. */
function LibraryFormModal({
  library,
  onClose,
  onSaved,
}: {
  library?: Library;
  onClose: () => void;
  onSaved?: (lib: Library) => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(library?.name ?? '');
  const [emoji, setEmoji] = useState(library?.emoji ?? '📁');
  const [kind, setKind] = useState<LibraryKind>(library?.kind ?? 'TEXT');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    if (!name.trim()) {
      toast.error('Give the library a name');
      return;
    }
    setBusy(true);
    try {
      const body = { name: name.trim(), emoji: emoji.trim() || '📁', kind };
      const lib = library
        ? await api.patch<Library>(`/libraries/${library.id}`, body)
        : await api.post<Library>('/libraries', body);
      qc.invalidateQueries({ queryKey: ['libraries'] });
      toast.success(library ? 'Library updated' : `“${lib.name}” created 📚`);
      onSaved?.(lib);
      onClose();
    } catch {
      toast.error('Could not save the library');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div className="modal" {...modalMotion} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={library ? 'Edit library' : 'New library'}>
          <h2 style={{ marginTop: 0 }}>{library ? '✏️ Edit library' : '＋ New library'}</h2>

          <div className="field" style={{ display: 'flex', gap: 10 }}>
            <div style={{ width: 74 }}>
              <label htmlFor="lib-emoji">Emoji</label>
              <EmojiPicker id="lib-emoji" value={emoji} onChange={setEmoji} label="Library emoji" />
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="lib-name">Name</label>
              <input id="lib-name" type="text" maxLength={80} autoFocus value={name} placeholder="e.g. Recipes, Places, Quotes" onChange={(e) => setName(e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label>What will you put in it?</label>
            <div className="lib-kind-row" role="radiogroup" aria-label="Entry type">
              {KIND_CHOICES.map((k) => (
                <button
                  type="button"
                  key={k.id}
                  role="radio"
                  aria-checked={kind === k.id}
                  className={`lib-kind ${kind === k.id ? 'on' : ''}`}
                  onClick={() => setKind(k.id)}
                >
                  <span className="lib-kind-emoji">{k.emoji}</span>
                  <span className="lib-kind-label">{k.label}</span>
                  <span className="lib-kind-hint">{k.hint}</span>
                </button>
              ))}
            </div>
            {library && library.entries.length > 0 && (
              <div style={{ margin: '6px 0 0' }}><InfoTooltip content="Existing entries keep their content — this only changes the add-entry form." /></div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !name.trim()}>
              {busy ? 'Saving…' : library ? 'Save changes' : 'Create library'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
