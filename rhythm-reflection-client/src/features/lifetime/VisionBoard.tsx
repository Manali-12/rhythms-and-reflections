import { InfoTooltip } from '../../components/InfoTooltip';
import { useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RichTextarea } from '../../components/RichTextarea';
import { useSaveSetting, useSettings, type AppSettings, type VisionArea, type VisionEntry, type VisionWheelData } from '../../api/settings';
import { useDebounced } from '../../hooks/useDebounced';
import { compressPhoto } from '../../lib/image';
import { Icon } from '../../components/Icon';

/* ------------------------------------------------------------------ defaults */

/** The 6 life areas the board starts with (users can rename/recolor/emoji them). */
export const DEFAULT_VISION: VisionArea[] = [
  { id: 'health', emoji: '💪', name: 'Health & vitality', color: '#4f8a5c', targetYear: null, intention: '' },
  { id: 'mind', emoji: '🧠', name: 'Learning & mind', color: '#3f7fc4', targetYear: null, intention: '' },
  { id: 'work', emoji: '🚀', name: 'Work & contribution', color: '#d97757', targetYear: null, intention: '' },
  { id: 'people', emoji: '🤝', name: 'Relationships', color: '#c85f86', targetYear: null, intention: '' },
  { id: 'home', emoji: '🏡', name: 'Home & environment', color: '#b08968', targetYear: null, intention: '' },
  { id: 'play', emoji: '🎬', name: 'Entertainment & fun', color: '#e0a83c', targetYear: null, intention: '' },
  { id: 'legacy', emoji: '🕊️', name: 'Meaning & legacy', color: '#7a63c9', targetYear: null, intention: '' },
];

/**
 * A stored board predates any area added later (e.g. 🎬 Entertainment) —
 * append the missing defaults so every board keeps up without a data migration.
 * Users' own edits/reorders always win; nothing is ever removed.
 */
function withMissingAreas(list: VisionArea[]): VisionArea[] {
  const missing = DEFAULT_VISION.filter((d) => !list.some((a) => a.id === d.id));
  return missing.length ? [...list, ...missing] : list;
}

const EMOJI_CHOICES = [
  '💪', '🧠', '🚀', '🤝', '🏡', '🕊️', '🌈', '⭐', '🔥', '🎨',
  '🌱', '💰', '❤️', '🎯', '📚', '✈️', '🧘', '🎓', '🏠', '👨‍👩‍👧',
];
const COLORS = ['#4f8a5c', '#3f7fc4', '#d97757', '#c85f86', '#7a63c9', '#b08968', '#2f9e8f', '#e0a83c'];

/* ------------------------------------------------------------------ persistence */

/**
 * Shared settings-object store: local state wins immediately (optimistic),
 * a 700ms-debounced whole-object save follows, rollback + refetch on error.
 * Both the Vision board and the Plan/Reflect fields use this so edits made
 * seconds apart in different fields never overwrite each other.
 */
export function usePersistedSettingObject<K extends 'visionBoard' | 'lifetimeReflect' | 'visionPhotos' | 'visionWheel' | 'milestoneArchive', T extends object>(key: K, fallback: T) {
  const { data: settings } = useSettings();
  const qc = useQueryClient();
  const save = useSaveSetting();

  const [local, setLocal] = useState<T | null>(null);
  const pending = useRef<T | null>(null);

  const stored = (settings?.[key] as T | undefined) ?? fallback;
  const value = local ?? stored;

  const flush = useDebounced(() => {
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    save.mutate(
      { key, value: next },
      {
        onError: () => {
          qc.invalidateQueries({ queryKey: ['settings'] });
          toast.error('Could not save — check your connection');
        },
      },
    );
  }, 700);

  const set = (updater: (prev: T) => T) => {
    const next = updater(value);
    setLocal(next);
    pending.current = next;
    flush();
  };

  return { value, set };
}

/** 🖼️ Vision board areas (also powers the 🧭 Plan tab's text fields). */
export function useVisionBoard() {
  const { value, set } = usePersistedSettingObject('visionBoard', DEFAULT_VISION);
  const stored = Array.isArray(value) && value.length > 0 ? value : DEFAULT_VISION;
  const areas = withMissingAreas(stored);
  const allAreas = (prev: unknown): VisionArea[] =>
    Array.isArray(prev) && prev.length > 0 ? withMissingAreas(prev as VisionArea[]) : DEFAULT_VISION;
  const update = (id: string, patch: Partial<VisionArea>) =>
    set((prev) => allAreas(prev).map((a) => (a.id === id ? { ...a, ...patch } : a)));
  const add = (patch?: Partial<VisionArea>) => {
    const id = `area-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const created: VisionArea = {
      id,
      emoji: patch?.emoji ?? '⭐',
      name: patch?.name ?? 'New area',
      color: patch?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)],
      targetYear: null,
      intention: '',
      ...patch,
    };
    set((prev) => [...allAreas(prev), created]);
    return created;
  };
  /** Swap a slice with its neighbour (`-1` up / `+1` down). */
  const move = (id: string, direction: -1 | 1) =>
    set((prev) => {
      const list = [...allAreas(prev)];
      const idx = list.findIndex((a) => a.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return list;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return list;
    });
  const remove = (id: string) =>
    set((prev) => {
      const list = allAreas(prev).filter((a) => a.id !== id);
      return list.length ? list : DEFAULT_VISION;
    });
  return { areas, update, add, move, remove };
}

/** 💭 Reflect tab fields (values / legacy) — same store pattern, own key. */
export function useLifetimeReflect() {
  const { value, set } = usePersistedSettingObject('lifetimeReflect', { values: '', legacy: '' });
  const draft = (k: 'values' | 'legacy') => value[k] ?? '';
  const setDraft = (k: 'values' | 'legacy') => (v: string) => set((prev) => ({ ...prev, [k]: v }));
  return { draft, setDraft };
}

/** Max photos per life-area card (a 2×2 collage). */
export const VISION_PHOTO_LIMIT = 4;

/**
 * 📷 Photo collages for the vision board — stored in their own settings key
 * (`visionPhotos`) so text edits never re-send megabytes of image data.
 * Photos are compressed data-URLs; they ride the Drive/JSON backup.
 */
export function useVisionPhotos() {
  const { value, set } = usePersistedSettingObject('visionPhotos', {} as Record<string, string[]>);
  const get = (areaId: string): string[] => value[areaId] ?? [];
  const add = (areaId: string, url: string) =>
    set((prev) => {
      const list = prev[areaId] ?? [];
      if (list.length >= VISION_PHOTO_LIMIT) return prev;
      return { ...prev, [areaId]: [...list, url] };
    });
  const remove = (areaId: string, idx: number) =>
    set((prev) => {
      const list = prev[areaId] ?? [];
      const next = list.filter((_, i) => i !== idx);
      return next.length ? { ...prev, [areaId]: next } : Object.fromEntries(Object.entries(prev).filter(([k]) => k !== areaId));
    });
  return { get, add, remove };
}

export type VisionPhotos = ReturnType<typeof useVisionPhotos>;

/** 🎡 Year Board wheel state — slice levels + pinned entries, saved to `visionWheel`. */
export function useVisionWheel() {
  const { value, set } = usePersistedSettingObject<'visionWheel', VisionWheelData>('visionWheel', {});
  const levels = value.levels ?? {};
  const entries = value.entries ?? {};
  const getLevel = (areaId: string) => Math.max(1, Math.min(4, Number(levels[areaId]) || 1));
  const setLevel = (areaId: string, level: number) =>
    set((prev) => ({ ...prev, levels: { ...(prev.levels ?? {}), [areaId]: Math.max(1, Math.min(4, level)) } }));
  const getEntries = (areaId: string): VisionEntry[] => entries[areaId] ?? [];
  const addEntry = (areaId: string, entry: Omit<VisionEntry, 'id'>) => {
    const full: VisionEntry = { ...entry, id: `ve-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` };
    set((prev) => ({ ...prev, entries: { ...(prev.entries ?? {}), [areaId]: [...(prev.entries?.[areaId] ?? []), full] } }));
    return full;
  };
  const updateEntry = (areaId: string, id: string, patch: Partial<VisionEntry>) =>
    set((prev) => ({
      ...prev,
      entries: {
        ...(prev.entries ?? {}),
        [areaId]: (prev.entries?.[areaId] ?? []).map((e) => (e.id === id ? { ...e, ...patch } : e)),
      },
    }));
  const removeEntry = (areaId: string, id: string) =>
    set((prev) => ({
      ...prev,
      entries: {
        ...(prev.entries ?? {}),
        [areaId]: (prev.entries?.[areaId] ?? []).filter((e) => e.id !== id),
      },
    }));
  return { levels, entries, getLevel, setLevel, getEntries, addEntry, updateEntry, removeEntry };
}

export type VisionWheel = ReturnType<typeof useVisionWheel>;

/* ------------------------------------------------------------------ board UI */

export function VisionBoardPanel({
  areas,
  update,
  photos,
  embedded = false,
}: {
  areas: VisionArea[];
  update: (id: string, patch: Partial<VisionArea>) => void;
  photos: VisionPhotos;
  /** When true, renders only the card grid for embedding inside another panel. */
  embedded?: boolean;
}) {
  const [emojiFor, setEmojiFor] = useState<string | null>(null);
  // Same settings object as Year → Board's 7-slice wheel; levels + pins stay unified.
  const wheel = useVisionWheel();
  // collage: one shared hidden file input — `pickFor` says which card asked
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ areaId: string; idx: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const openPicker = (areaId: string) => {
    setPickFor(areaId);
    fileRef.current?.click();
  };

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file || !pickFor) return;
    try {
      const url = await compressPhoto(file, 1000, 0.75); // small — up to 4 ride the settings row
      photos.add(pickFor, url);
      toast.success('Photo added to the board 📷');
    } catch {
      toast.error('Could not read that image');
    }
  };

  const viewingUrl = viewing ? (photos.get(viewing.areaId)[viewing.idx] ?? null) : null;
  const viewingArea = viewing ? areas.find((a) => a.id === viewing.areaId) : null;

  return (
    <section className={embedded ? 'vb-embedded' : 'panel'}>
      {!embedded && (
        <div className="panel-header">
          <div>
            <h2 className="panel-title"><span className="emoji"><Icon name="image" size={15} strokeWidth={2.2} /></span> Vision board <InfoTooltip content="Colour-coded life areas with a target year and a photo collage — tap the emoji or a swatch to personalise. Areas, levels and pins are shared live with Year → Board's wheel & collage." /></h2>
          </div>
          <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{areas.length} areas</span>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />
      <div className="vb-grid">
        {areas.map((a) => (
          <div className="vb-card" key={a.id} style={{ '--vb-accent': a.color } as CSSProperties}>
            <div className="vb-head">
              <button
                type="button"
                className="vb-emoji"
                aria-label={`Change the emoji for ${a.name}`}
                onClick={() => setEmojiFor((cur) => (cur === a.id ? null : a.id))}
              >
                {a.emoji}
              </button>
              <input
                className="vb-name"
                value={a.name}
                maxLength={60}
                aria-label="Area name"
                onChange={(e) => update(a.id, { name: e.target.value })}
              />
              <input
                className="vb-year"
                type="number"
                min={2020}
                max={2100}
                placeholder="Year"
                aria-label={`Target year for ${a.name}`}
                value={a.targetYear ?? ''}
                onChange={(e) => update(a.id, { targetYear: e.target.value === '' ? null : Number(e.target.value) })}
              />
              <button
                type="button"
                className={`vb-done ${a.done ? 'on' : ''}`}
                aria-pressed={!!a.done}
                aria-label={`Mark ${a.name} as accomplished`}
                title={a.done ? 'Accomplished ✓ — tap to undo' : 'Mark this area as accomplished — its photos join the Collage'}
                onClick={() => update(a.id, { done: !a.done })}
              >
                {a.done ? '✅' : '⬜'}
              </button>
            </div>

            {emojiFor === a.id && (
              <>
                <button type="button" className="vb-pop-backdrop" aria-label="Close emoji picker" onClick={() => setEmojiFor(null)} />
                <div className="vb-pop" role="listbox" aria-label="Pick an emoji">
                  {EMOJI_CHOICES.map((e) => (
                    <button
                      type="button"
                      key={e}
                      className={`vb-pop-opt ${e === a.emoji ? 'on' : ''}`}
                      onClick={() => {
                        update(a.id, { emoji: e });
                        setEmojiFor(null);
                      }}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="vb-body">
              <div className="vb-accent-bar" />
              <RichTextarea
                className="small vb-intention"
                value={a.intention}
                onChange={(v) => update(a.id, { intention: v })}
                placeholder={`Long-term intention for ${a.name.toLowerCase()}…`}
                ariaLabel={`${a.name} intention`}
              />
            </div>

            <Link
              to="/year/current?tab=board"
              className="vb-wheel-link"
              title="Shared with Year → Board's 7-part wheel & collage — open to set levels and pin notes, photos or checklists"
            >
              <span>◉ Level {wheel.getLevel(a.id)}</span>
              <span className="muted">· {wheel.getEntries(a.id).length} pin{wheel.getEntries(a.id).length === 1 ? '' : 's'} →</span>
            </Link>

            {/* 📷 2×2 collage — up to 4 photos per area */}
            <div className="vb-collage" role="group" aria-label={`Photos for ${a.name}`}>
              {photos.get(a.id).map((url, i) => (
                <button
                  type="button"
                  key={`${a.id}-${i}`}
                  className="vb-shot"
                  aria-label={`View photo ${i + 1} for ${a.name}`}
                  onClick={() => setViewing({ areaId: a.id, idx: i })}
                >
                  <img src={url} alt="" />
                </button>
              ))}
              {photos.get(a.id).length < VISION_PHOTO_LIMIT && (
                <button
                  type="button"
                  className="vb-shot vb-shot-add"
                  aria-label={`Add a photo to ${a.name}`}
                  onClick={() => openPicker(a.id)}
                >
                  <span aria-hidden="true">＋</span>
                  <small>Photo</small>
                </button>
              )}
            </div>

            <div className="vb-swatches" role="group" aria-label={`Colours for ${a.name}`}>
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`vb-swatch ${a.color === c ? 'on' : ''}`}
                  style={{ background: c }}
                  aria-label={`Set colour`}
                  onClick={() => update(a.id, { color: c })}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 🔍 photo lightbox */}
      {viewing && viewingUrl && viewingArea && (
        <div className="modal-backdrop" role="presentation" onClick={() => setViewing(null)}>
          <div className="modal" role="dialog" aria-label={`Photo for ${viewingArea.name}`} onClick={(e) => e.stopPropagation()}>
            <img src={viewingUrl} alt="" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12 }}>
              <span className="muted" style={{ fontSize: 13 }}>{viewingArea.emoji} {viewingArea.name}</span>
              <span style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    photos.remove(viewing.areaId, viewing.idx);
                    setViewing(null);
                    toast.success('Photo removed');
                  }}
                >
                  🗑 Remove
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setViewing(null)}>Close</button>
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * 📸 Collage — a massive board of every photo from vision areas marked ✅
 * accomplished. Masonry-style CSS columns; tap a photo to view it big.
 */
export function CollagePanel({ areas, photos }: { areas: VisionArea[]; photos: VisionPhotos }) {
  const [viewing, setViewing] = useState<{ url: string; area: VisionArea } | null>(null);

  const doneAreas = areas.filter((a) => a.done);
  const shots = doneAreas.flatMap((a) => photos.get(a.id).map((url) => ({ url, area: a })));

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title"><span className="emoji"><Icon name="image" size={15} strokeWidth={2.2} /></span> Accomplished collage</h2>
          <InfoTooltip content="A massive wall of photos from every vision area you’ve marked ✅ — your wins, all in one place." />
        </div>
        <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
          {doneAreas.length} done · {shots.length} photo{shots.length === 1 ? '' : 's'}
        </span>
      </div>

      {doneAreas.length === 0 ? (
        <div className="empty-note">
          🏆 Nothing marked accomplished yet — tap <strong>✅</strong> on a vision card (Vision board tab) and its photos
          will fill this wall.
        </div>
      ) : shots.length === 0 ? (
        <div className="empty-note">
          📷 {doneAreas.length === 1 ? 'That area is' : `${doneAreas.length} areas are`} accomplished but have no photos
          yet — add them on the Vision board.
        </div>
      ) : (
        <div className="collage-grid">
          {shots.map((s, i) => (
            <button
              type="button"
              key={`${s.area.id}-${i}`}
              className="collage-shot"
              aria-label={`View photo from ${s.area.name}`}
              onClick={() => setViewing(s)}
            >
              <img src={s.url} alt="" loading="lazy" />
              <span className="collage-tag" style={{ background: s.area.color }}>
                {s.area.emoji} {s.area.name}
              </span>
            </button>
          ))}
        </div>
      )}

      {viewing && (
        <div className="modal-backdrop" role="presentation" onClick={() => setViewing(null)}>
          <div className="modal" role="dialog" aria-label={`Photo from ${viewing.area.name}`} onClick={(e) => e.stopPropagation()}>
            <img src={viewing.url} alt="" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12 }}>
              <span className="muted" style={{ fontSize: 13 }}>{viewing.area.emoji} {viewing.area.name}</span>
              <button type="button" className="btn btn-primary" onClick={() => setViewing(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Type re-export so consumers don't need the settings module for board props. */
export type { VisionArea, AppSettings };
