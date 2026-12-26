import { InfoTooltip } from '../../components/InfoTooltip';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { parseISODate, toISODate } from '../../api/dates';
import { compressPhoto } from '../../lib/image';
import {
  POINTER_CATEGORIES,
  SPOTLIGHT_KINDS,
  useSaveSettingList,
  useSettings,
  type CalendarPointer,
  type PointerCategory,
  type PointerPhoto,
  type SpotlightKind,
} from '../../api/settings';
import { Icon } from '../../components/Icon';
import { RichTextarea } from '../../components/RichTextarea';
import { renderRich } from '../../lib/rich';

type TaskStatus = 'PLANNED' | 'PENDING' | 'DONE' | 'DROPPED';
type Task = { id: string; title: string; status: TaskStatus; periodStart: string; isPriority: boolean; sortOrder: number };
type TimeBlock = {
  id: string;
  entryDate: string;
  kind: 'PLANNED' | 'ACTUAL';
  startTime: string;
  endTime: string | null;
  title: string;
  category: 'PRODUCTIVE' | 'NEUTRAL' | 'REST' | 'WASTE';
  notes: string;
};

type Chip = { key: string; emoji: string; label: string; spotlight?: boolean; kind?: 'planned' | 'actual' | 'pointer' };

const BLOCK_EMOJI: Record<TimeBlock['category'], string> = {
  PRODUCTIVE: '🟢',
  REST: '🔵',
  NEUTRAL: '🟡',
  WASTE: '🔴',
};

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_CHIPS = 3;
const MAX_POINTER_PHOTOS = 3;

const pad = (n: number) => `${n}`.padStart(2, '0');
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(parseISODate(`${month}-01`));
const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(parseISODate(iso));

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function catMeta(category: PointerCategory) {
  return POINTER_CATEGORIES.find((c) => c.id === category) ?? POINTER_CATEGORIES[4];
}

function spotlightEmoji(kind?: SpotlightKind) {
  return SPOTLIGHT_KINDS.find((k) => k.id === kind)?.emoji ?? '⭐';
}

function clampRange(a: string, b: string): { start: string; end: string } {
  return a <= b ? { start: a, end: b } : { start: b, end: a };
}

function datesInRange(start: string, end: string): string[] {
  const out: string[] = [];
  let d = parseISODate(start);
  const last = parseISODate(end);
  while (d <= last) {
    out.push(toISODate(d));
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return out;
}

function pointerTouchesDay(p: CalendarPointer, iso: string) {
  return iso >= p.startDate && iso <= p.endDate;
}

const modalMotion = {
  initial: { opacity: 0, scale: 0.96, y: 12 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: 8 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

/* ------------------------------------------------------------- task row */

function DayTaskRow({
  task,
  onPatch,
  onDelete,
}: {
  task: Task;
  onPatch: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  useEffect(() => setTitle(task.title), [task.title]);
  const done = task.status === 'DONE';

  const commit = () => {
    const next = title.trim();
    if (next && next !== task.title) onPatch({ title: next });
    else if (!next) setTitle(task.title);
  };

  return (
    <div className={`day-task-row ${done ? 'done' : ''}`}>
      <button
        type="button"
        className={`todo-check ${done ? 'done' : ''}`}
        aria-label={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
        aria-pressed={done}
        onClick={() => onPatch({ status: done ? 'PLANNED' : 'DONE' })}
      >
        {done ? '✓' : ''}
      </button>
      <input
        className="todo-title"
        value={title}
        aria-label="Event title"
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
      <button
        type="button"
        className={`todo-progress ${task.isPriority ? 'on' : ''}`}
        aria-label={task.isPriority ? `Remove priority from ${task.title}` : `Make ${task.title} the day's priority`}
        aria-pressed={task.isPriority}
        title="Day priority"
        onClick={() => onPatch({ isPriority: !task.isPriority })}
      >
        📌
      </button>
      <button type="button" className="todo-delete" aria-label={`Delete ${task.title}`} onClick={onDelete}>
        ✕
      </button>
    </div>
  );
}

/* ---------------------------------------------------- range composer */

type ComposerDraft = {
  startDate: string;
  endDate: string;
  title: string;
  category: PointerCategory;
  color: string;
  notes: string;
  spotlight: boolean;
  spotlightKind: SpotlightKind;
  photos: PointerPhoto[];
  editingId?: string;
};

function RangeComposer({
  draft,
  onChange,
  onSave,
  onCancel,
  onDelete,
  busy,
}: {
  draft: ComposerDraft;
  onChange: (patch: Partial<ComposerDraft>) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  busy?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const rangeLabel =
    draft.startDate === draft.endDate
      ? dayLabel(draft.startDate)
      : `${dayLabel(draft.startDate)} → ${dayLabel(draft.endDate)}`;

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_POINTER_PHOTOS - draft.photos.length;
    if (room <= 0) {
      toast.error(`Up to ${MAX_POINTER_PHOTOS} photos per spotlight`);
      return;
    }
    const picked = Array.from(files).slice(0, room);
    try {
      const urls = await Promise.all(picked.map((f) => compressPhoto(f, 1200, 0.8)));
      onChange({
        photos: [
          ...draft.photos,
          ...urls.map((dataUrl) => ({ id: newId(), dataUrl, objectPosition: '50% 50%' })),
        ],
        spotlight: true,
      });
    } catch {
      toast.error('Could not add photo');
    }
  };

  return (
    <motion.div className="modal" {...modalMotion} onClick={(e) => e.stopPropagation()}>
      <h2 style={{ marginTop: 0 }}>
        {draft.editingId ? '✏️ Edit range' : '🗓️ Range composer'}
      </h2>
      <p className="muted" style={{ marginTop: -6, fontSize: 13 }}>
        {rangeLabel}
        {draft.startDate !== draft.endDate && (
          <span> · {datesInRange(draft.startDate, draft.endDate).length} days</span>
        )}
      </p>

      <div className="field range-date-fields">
        <label>
          Start
          <input
            type="date"
            value={draft.startDate}
            aria-label="Range start date"
            onChange={(e) => {
              const start = e.target.value;
              if (!start) return;
              const { start: s, end } = clampRange(start, draft.endDate || start);
              onChange({ startDate: s, endDate: end });
            }}
          />
        </label>
        <label>
          End
          <input
            type="date"
            value={draft.endDate}
            aria-label="Range end date"
            onChange={(e) => {
              const end = e.target.value;
              if (!end) return;
              const { start, end: e2 } = clampRange(draft.startDate || end, end);
              onChange({ startDate: start, endDate: e2 });
            }}
          />
        </label>
      </div>

      <div className="field">
        <label>Title</label>
        <input
          type="text"
          value={draft.title}
          placeholder="Trip, retreat, sprint…"
          aria-label="Range title"
          autoFocus
          onChange={(e) => onChange({ title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && draft.title.trim()) onSave();
          }}
        />
      </div>

      <div className="field">
        <label>Category</label>
        <div className="pointer-cat-row" role="radiogroup" aria-label="Category">
          {POINTER_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={draft.category === c.id}
              className={`pointer-cat ${draft.category === c.id ? 'active' : ''}`}
              style={{ '--pc': c.color } as CSSProperties}
              onClick={() => onChange({ category: c.id, color: c.color })}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Colour</label>
        <div className="color-pick-row">
          {POINTER_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`color-swatch ${draft.color === c.color ? 'active' : ''}`}
              style={{ background: c.color }}
              aria-label={c.label}
              onClick={() => onChange({ color: c.color })}
            />
          ))}
          <input
            type="color"
            value={draft.color}
            aria-label="Custom colour"
            onChange={(e) => onChange({ color: e.target.value })}
            style={{ width: 32, height: 28, border: 0, background: 'transparent', cursor: 'pointer' }}
          />
        </div>
      </div>

      <div className="field">
        <label className="field-label-row">
          <input
            type="checkbox"
            checked={draft.spotlight}
            onChange={(e) => onChange({ spotlight: e.target.checked })}
          />{' '}
          Spotlight / keepsake
          <InfoTooltip content="Milestone, Core Memory, Accomplished, or Loved It — styled distinctly, with optional photo collage." />
        </label>
        {draft.spotlight && (
          <div className="pointer-cat-row" role="radiogroup" aria-label="Spotlight kind" style={{ marginTop: 8 }}>
            {SPOTLIGHT_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={draft.spotlightKind === k.id}
                className={`pointer-cat ${draft.spotlightKind === k.id ? 'active' : ''}`}
                onClick={() => onChange({ spotlightKind: k.id })}
              >
                {k.emoji} {k.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {draft.spotlight && (
        <div className="field">
          <label className="field-label-row">
            Photos (up to {MAX_POINTER_PHOTOS})
            <InfoTooltip content="Reuses the same compressed photo store as Gallery / Photo of the day. Crop framing is respected via object-position." />
          </label>
          <div className="pointer-photo-row">
            {draft.photos.map((ph) => (
              <div key={ph.id} className="pointer-photo-thumb">
                <img src={ph.dataUrl} alt="" style={{ objectPosition: ph.objectPosition || '50% 50%' }} />
                <button
                  type="button"
                  className="pointer-photo-del"
                  aria-label="Remove photo"
                  onClick={() => onChange({ photos: draft.photos.filter((p) => p.id !== ph.id) })}
                >
                  ✕
                </button>
              </div>
            ))}
            {draft.photos.length < MAX_POINTER_PHOTOS && (
              <button type="button" className="pointer-photo-add" onClick={() => fileRef.current?.click()}>
                + Photo
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void addPhotos(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      )}

      <div className="field">
        <label>Notes (optional)</label>
        <RichTextarea value={draft.notes} onChange={(notes) => onChange({ notes })} placeholder="Anything to remember…" ariaLabel="Range notes" />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          {onDelete && (
            <button type="button" className="btn" style={{ color: 'var(--danger)' }} onClick={onDelete}>
              Delete
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={onSave} disabled={!draft.title.trim() || busy}>
            {draft.editingId ? 'Save' : 'Add range'}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/* ---------------------------------------------------- spotlight lightbox */

function SpotlightLightbox({
  pointer,
  onClose,
  onEdit,
}: {
  pointer: CalendarPointer;
  onClose: () => void;
  onEdit: () => void;
}) {
  const meta = catMeta(pointer.category);
  const photos = pointer.photos ?? [];
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="modal spotlight-lightbox" {...modalMotion} onClick={(e) => e.stopPropagation()}>
        <div className="spotlight-lb-head">
          <span className="spotlight-lb-badge" aria-hidden="true">
            {pointer.spotlight ? spotlightEmoji(pointer.spotlightKind) : meta.emoji}
          </span>
          <div>
            <h2 style={{ margin: 0 }}>{pointer.title}</h2>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
              {pointer.startDate === pointer.endDate
                ? dayLabel(pointer.startDate)
                : `${dayLabel(pointer.startDate)} → ${dayLabel(pointer.endDate)}`}
              {' · '}
              {meta.label}
              {pointer.spotlightKind && ` · ${SPOTLIGHT_KINDS.find((k) => k.id === pointer.spotlightKind)?.label}`}
            </p>
          </div>
        </div>
        {photos.length > 0 && (
          <div className={`spotlight-lb-grid count-${Math.min(photos.length, 3)}`}>
            {photos.map((ph) => (
              <img
                key={ph.id}
                src={ph.dataUrl}
                alt={ph.caption || pointer.title}
                style={{ objectPosition: ph.objectPosition || '50% 50%' }}
              />
            ))}
          </div>
        )}
        {pointer.notes && <div className="spotlight-lb-notes">{renderRich(pointer.notes)}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
          <button type="button" className="btn" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------------------------------------------------------- month calendar */

export function MonthCalendar({ month }: { month: string }) {
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const { replace: replacePointers } = useSaveSettingList<CalendarPointer>();
  const pointers = settings?.calendarPointers ?? [];

  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${pad(daysInMonth)}`;
  const today = toISODate(new Date());

  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ['tasks-range', month],
    queryFn: () => api.get(`/tasks?from=${from}&to=${to}`),
  });
  const { data: blocks = [] } = useQuery<TimeBlock[]>({
    queryKey: ['time-blocks-range', month],
    queryFn: () => api.get(`/time-blocks?from=${from}&to=${to}`),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['tasks-range'] });
    qc.invalidateQueries({ queryKey: ['day-tasks'] });
    qc.invalidateQueries({ queryKey: ['time-blocks-range'] });
    qc.invalidateQueries({ queryKey: ['time-blocks'] });
  };

  const createTask = useMutation({
    mutationFn: ({ date, title }: { date: string; title: string }) =>
      api.post('/tasks', { title, horizon: 'DAY', periodStart: date }),
    onSuccess: invalidate,
    onError: () => toast.error('Could not add event'),
  });
  const patchTask = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => api.patch(`/tasks/${id}`, patch),
    onSuccess: invalidate,
    onError: () => {
      toast.error('Could not update event');
      invalidate();
    },
  });
  const deleteTask = useMutation({
    mutationFn: (id: string) => api.del(`/tasks/${id}`),
    onSuccess: invalidate,
    onError: () => {
      toast.error('Could not delete event');
      invalidate();
    },
  });

  /* ---------- grid (Monday-first, padded with dimmed adjacent months) ---------- */
  const isoFor = (yy: number, mm: number, dd: number) => `${yy}-${pad(mm)}-${pad(dd)}`;
  const cells: { iso: string; day: number; other: boolean }[] = [];
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const offset = (firstDow + 6) % 7;
  const prev = m === 1 ? { y: y - 1, mm: 12 } : { y, mm: m - 1 };
  const prevDays = new Date(Date.UTC(prev.y, prev.mm, 0)).getUTCDate();
  for (let i = offset; i > 0; i--) cells.push({ iso: isoFor(prev.y, prev.mm, prevDays - i + 1), day: prevDays - i + 1, other: true });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ iso: isoFor(y, m, d), day: d, other: false });
  const next = m === 12 ? { y: y + 1, mm: 1 } : { y, mm: m + 1 };
  let trailing = 1;
  while (cells.length % 7 !== 0) cells.push({ iso: isoFor(next.y, next.mm, trailing), day: trailing++, other: true });

  const weeks = useMemo(() => {
    const rows: (typeof cells)[] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [cells]);

  const monthPointers = useMemo(
    () => pointers.filter((p) => p.endDate >= from && p.startDate <= to),
    [pointers, from, to],
  );

  const tasksByDay: Record<string, Task[]> = {};
  for (const t of tasks) (tasksByDay[t.periodStart.slice(0, 10)] ??= []).push(t);
  const blocksByDay: Record<string, TimeBlock[]> = {};
  for (const b of blocks) (blocksByDay[b.entryDate.slice(0, 10)] ??= []).push(b);

  /** Concise Planned vs Actual/Completed indicators — not every sub-task. */
  const chipsFor = (iso: string): Chip[] => {
    const singles = monthPointers
      .filter((p) => p.kind === 'single' && pointerTouchesDay(p, iso))
      .map((p) => ({
        key: `p-${p.id}`,
        emoji: p.spotlight ? spotlightEmoji(p.spotlightKind) : catMeta(p.category).emoji,
        label: p.title,
        spotlight: Boolean(p.spotlight),
      }));

    const dayTasks = tasksByDay[iso] ?? [];
    const plannedTasks = dayTasks.filter((t) => t.status !== 'DONE' && t.status !== 'DROPPED');
    const doneTasks = dayTasks.filter((t) => t.status === 'DONE');
    const dayBlocks = blocksByDay[iso] ?? [];
    const plannedBlocks = dayBlocks.filter((b) => b.kind === 'PLANNED');
    const actualBlocks = dayBlocks.filter((b) => b.kind === 'ACTUAL');

    const status: Chip[] = [];
    const plannedN = plannedTasks.length + plannedBlocks.length;
    const doneN = doneTasks.length + actualBlocks.length;
    if (plannedN > 0) {
      status.push({
        key: `planned-${iso}`,
        emoji: '◐',
        label: `${plannedN} planned`,
        kind: 'planned',
      });
    }
    if (doneN > 0) {
      status.push({
        key: `done-${iso}`,
        emoji: '●',
        label: `${doneN} actual / completed`,
        kind: 'actual',
      });
    }

    return [
      ...singles.slice(0, 1).map((s) => ({ ...s, kind: 'pointer' as const })),
      ...status,
    ].slice(0, MAX_CHIPS);
  };

  /* ---------- day modal ---------- */
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    setDraft('');
  }, [selected]);

  const selectedTasks = selected ? tasksByDay[selected] ?? [] : [];
  const selectedBlocks = selected ? blocksByDay[selected] ?? [] : [];
  const selectedPointers = selected ? monthPointers.filter((p) => pointerTouchesDay(p, selected)) : [];

  const submitDraft = () => {
    const title = draft.trim();
    if (!title || !selected) return;
    createTask.mutate({ date: selected, title }, { onSuccess: () => setDraft('') });
  };

  /* ---------- range drag ---------- */
  const [rangeMode, setRangeMode] = useState(false);
  const [dragOrigin, setDragOrigin] = useState<string | null>(null);
  const [dragHover, setDragHover] = useState<string | null>(null);
  const dragging = Boolean(dragOrigin);
  const [composer, setComposer] = useState<ComposerDraft | null>(null);
  const [inspect, setInspect] = useState<CalendarPointer | null>(null);
  /** True only after the pointer spans a real multi-day (or Select-range) selection. */
  const suppressClick = useRef(false);
  const dragOriginRef = useRef<string | null>(null);
  const dragHoverRef = useRef<string | null>(null);

  const liveRange = useMemo(() => {
    if (!dragOrigin || !dragHover) return null;
    // Preview highlight only once the span is more than a tap (or Select range is on).
    if (dragOrigin === dragHover && !rangeMode) return null;
    return clampRange(dragOrigin, dragHover);
  }, [dragOrigin, dragHover, rangeMode]);

  const persistPointers = useCallback(
    (next: CalendarPointer[], ok?: string) => {
      replacePointers('calendarPointers', next, {
        onSuccess: () => ok && toast.success(ok),
        onError: () => toast.error('Could not save calendar pointer'),
      });
    },
    [replacePointers],
  );

  const openComposer = (start: string, end: string, existing?: CalendarPointer) => {
    const meta = existing ? catMeta(existing.category) : POINTER_CATEGORIES[0];
    setComposer({
      startDate: start,
      endDate: end,
      title: existing?.title ?? '',
      category: existing?.category ?? 'trip',
      color: existing?.color ?? meta.color,
      notes: existing?.notes ?? '',
      spotlight: existing?.spotlight ?? false,
      spotlightKind: existing?.spotlightKind ?? 'milestone',
      photos: existing?.photos ?? [],
      editingId: existing?.id,
    });
  };

  const saveComposer = () => {
    if (!composer) return;
    const title = composer.title.trim();
    if (!title) return;
    const now = new Date().toISOString();
    const { start: startDate, end: endDate } = clampRange(composer.startDate, composer.endDate);
    const kind: CalendarPointer['kind'] = startDate === endDate ? 'single' : 'range';
    const photos = composer.spotlight ? composer.photos.slice(0, MAX_POINTER_PHOTOS) : [];
    if (composer.editingId) {
      const next = pointers.map((p) =>
        p.id === composer.editingId
          ? {
              ...p,
              title,
              startDate,
              endDate,
              kind,
              category: composer.category,
              color: composer.color,
              notes: composer.notes,
              spotlight: composer.spotlight,
              spotlightKind: composer.spotlight ? composer.spotlightKind : undefined,
              photos,
              updatedAt: now,
              version: (p.version ?? 1) + 1,
            }
          : p,
      );
      persistPointers(next, kind === 'range' ? 'Range updated' : 'Pointer updated');
    } else {
      const created: CalendarPointer = {
        id: newId(),
        title,
        startDate,
        endDate,
        kind,
        category: composer.category,
        color: composer.color,
        notes: composer.notes,
        spotlight: composer.spotlight,
        spotlightKind: composer.spotlight ? composer.spotlightKind : undefined,
        photos,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      persistPointers([...pointers, created], kind === 'range' ? 'Range saved' : 'Event saved');
    }
    setComposer(null);
  };

  const deleteComposer = () => {
    if (!composer?.editingId) return;
    persistPointers(
      pointers.filter((p) => p.id !== composer.editingId),
      'Pointer deleted',
    );
    setComposer(null);
    setInspect(null);
  };

  /** Hit-test under the pointer — required because setPointerCapture blocks sibling pointerenter. */
  const hoverFromPoint = useCallback((clientX: number, clientY: number) => {
    if (!dragOriginRef.current) return;
    const el = document.elementFromPoint(clientX, clientY);
    const cell = el?.closest?.<HTMLElement>('[data-cal-iso]');
    const iso = cell?.dataset.calIso;
    if (!iso || iso === dragHoverRef.current) return;
    dragHoverRef.current = iso;
    setDragHover(iso);
  }, []);

  const onCellPointerDown = (iso: string, e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    // Desktop: always allow drag. Touch/mobile: only when Select range is on.
    const isTouch = e.pointerType === 'touch';
    if (isTouch && !rangeMode) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragOriginRef.current = iso;
    dragHoverRef.current = iso;
    setDragOrigin(iso);
    setDragHover(iso);
    suppressClick.current = false;
  };

  const endDrag = useCallback(() => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const hover = dragHoverRef.current ?? origin;
    const { start, end } = clampRange(origin, hover);
    const moved = start !== end || rangeMode;
    dragOriginRef.current = null;
    dragHoverRef.current = null;
    setDragOrigin(null);
    setDragHover(null);
    if (moved) {
      suppressClick.current = true;
      openComposer(start, end);
    }
  }, [rangeMode]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => hoverFromPoint(e.clientX, e.clientY);
    const up = () => endDrag();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [dragging, endDrag, hoverFromPoint]);

  type WeekRibbon = {
    id: string;
    title: string;
    startIdx: number;
    endIdx: number;
    color: string;
    spotlight: boolean;
    spotlightKind?: SpotlightKind;
    draft?: boolean;
    pointer?: CalendarPointer;
  };

  const ribbonsForWeek = (week: typeof cells): WeekRibbon[] => {
    const weekStart = week[0].iso;
    const weekEnd = week[6].iso;
    const ranges: Array<CalendarPointer | { id: string; title: string; startDate: string; endDate: string; category: PointerCategory; color: string; spotlight: boolean; spotlightKind?: SpotlightKind }> = [
      ...monthPointers.filter((p) => p.kind === 'range'),
      ...(liveRange && liveRange.start !== liveRange.end
        ? [
            {
              id: '__draft__',
              title: 'New range',
              startDate: liveRange.start,
              endDate: liveRange.end,
              category: 'trip' as const,
              color: 'var(--accent)',
              spotlight: false,
            },
          ]
        : []),
    ];

    return ranges
      .map((p) => {
        if (p.endDate < weekStart || p.startDate > weekEnd) return null;
        const startIdx = week.findIndex((c) => c.iso >= p.startDate);
        const endIdxRev = [...week].reverse().findIndex((c) => c.iso <= p.endDate);
        if (startIdx < 0 || endIdxRev < 0) return null;
        const endIdx = 6 - endIdxRev;
        const color = p.color || catMeta(p.category).color;
        return {
          id: p.id,
          title: p.title,
          startIdx,
          endIdx,
          color,
          spotlight: Boolean(p.spotlight),
          spotlightKind: 'spotlightKind' in p ? p.spotlightKind : undefined,
          draft: p.id === '__draft__',
          pointer: p.id === '__draft__' ? undefined : (p as CalendarPointer),
        } satisfies WeekRibbon;
      })
      .filter((r): r is WeekRibbon => Boolean(r));
  };

  /** Pack overlapping week ribbons into lanes so tracks stay grid-aligned. */
  const packRibbonLanes = (ribbons: WeekRibbon[]): WeekRibbon[][] => {
    const sorted = [...ribbons].sort((a, b) => a.startIdx - b.startIdx || b.endIdx - a.endIdx);
    const lanes: WeekRibbon[][] = [];
    for (const r of sorted) {
      let placed = false;
      for (const lane of lanes) {
        if (lane.every((x) => x.endIdx < r.startIdx || x.startIdx > r.endIdx)) {
          lane.push(r);
          placed = true;
          break;
        }
      }
      if (!placed) lanes.push([r]);
    }
    return lanes;
  };

  const inLiveSpan = (iso: string) => Boolean(liveRange && iso >= liveRange.start && iso <= liveRange.end);

  return (
    <>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <span className="emoji">
                <Icon name="calendar" size={15} strokeWidth={2.2} />
              </span>{' '}
              {monthLabel(month)}{' '}
              <InfoTooltip content="Tap a day for plans. Drag across days (or turn on Select range) to mark a trip, retreat, or sprint as one connected ribbon." />
            </h2>
          </div>
          <div className="month-cal-tools">
            <button
              type="button"
              className={`btn btn-small ${rangeMode ? 'btn-primary' : ''}`}
              aria-pressed={rangeMode}
              onClick={() => setRangeMode((v) => !v)}
              title="On touch devices, turn this on then drag across days"
            >
              Select range
            </button>
            <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
              {tasks.length} plans · {monthPointers.length} pointers · {blocks.length} blocks
            </span>
          </div>
        </div>

        <div
          className={`month-cal ${dragging ? 'is-ranging' : ''}`}
          role="grid"
          aria-label={`Calendar for ${monthLabel(month)}`}
          style={{ touchAction: rangeMode || dragging ? 'none' : undefined }}
        >
          {DOW.map((d) => (
            <div key={d} className="month-cal-dow" role="columnheader">
              {d}
            </div>
          ))}
          {weeks.map((week) => {
            const weekRibbons = ribbonsForWeek(week);
            const lanes = packRibbonLanes(weekRibbons);
            const trackCount = Math.max(lanes.length, weekRibbons.length ? 1 : 0);
            return (
              <div
                key={week[0].iso}
                className="month-cal-week"
                role="row"
                style={{ '--track-lanes': trackCount } as CSSProperties}
              >
                <div className="month-cal-week-cells">
                  {week.map((cell) => {
                    const chips = chipsFor(cell.iso);
                    const visible = chips.slice(0, MAX_CHIPS);
                    const extra = chips.length - visible.length;
                    const dayPointers = monthPointers.filter((p) => pointerTouchesDay(p, cell.iso));
                    const spotlightPhotos = dayPointers
                      .filter((p) => p.spotlight)
                      .flatMap((p) => (p.photos ?? []).slice(0, 1).map((ph) => ({ ...ph, pointerId: p.id, title: p.title })));
                    const live = inLiveSpan(cell.iso);
                    return (
                      <button
                        type="button"
                        key={cell.iso}
                        role="gridcell"
                        data-cal-iso={cell.iso}
                        className={`month-cell ${cell.other ? 'other' : ''} ${cell.iso === today ? 'today' : ''} ${live ? 'range-hover' : ''} ${dragging ? 'dragging' : ''} ${trackCount ? 'has-tracks' : ''}`}
                        aria-label={`Open ${dayLabel(cell.iso)}`}
                        onPointerDown={(e) => onCellPointerDown(cell.iso, e)}
                        onClick={() => {
                          if (suppressClick.current) {
                            suppressClick.current = false;
                            return;
                          }
                          setSelected(cell.iso);
                        }}
                      >
                        <span className="month-cell-num">
                          {cell.day}
                          {cell.iso === today && (
                            <span className="month-cell-today-dot" aria-hidden="true">
                              •
                            </span>
                          )}
                        </span>
                        {spotlightPhotos.length > 0 && (
                          <span className="cal-photo-badge" aria-hidden="true">
                            {spotlightPhotos.slice(0, 3).map((ph) => (
                              <img
                                key={ph.id}
                                src={ph.dataUrl}
                                alt=""
                                style={{ objectPosition: ph.objectPosition || '50% 50%' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const ptr = monthPointers.find((p) => p.id === ph.pointerId);
                                  if (ptr) setInspect(ptr);
                                }}
                              />
                            ))}
                          </span>
                        )}
                        <span className="cal-chips">
                          {visible.map((chip) =>
                            chip.kind === 'planned' || chip.kind === 'actual' ? (
                              <span
                                key={chip.key}
                                className={`cal-status cal-status-${chip.kind}`}
                                title={chip.label}
                              >
                                <span className="cal-status-dot" aria-hidden="true" />
                                <span className="cal-status-n tabular-nums">{chip.label.split(' ')[0]}</span>
                              </span>
                            ) : (
                              <span key={chip.key} className={`cal-chip ${chip.spotlight ? 'spotlight' : ''}`} title={chip.label}>
                                {chip.emoji}
                              </span>
                            ),
                          )}
                          {extra > 0 && (
                            <span className="cal-more" title={chips.slice(MAX_CHIPS).map((c) => c.label).join('\n')}>
                              +{extra}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                  {trackCount > 0 && (
                    <div className="month-cal-tracks" aria-label="Range tracks">
                      {lanes.map((lane, laneIdx) => (
                        <div key={`lane-${laneIdx}`} className="month-cal-track-lane" style={{ '--lane': laneIdx } as CSSProperties}>
                          {lane.map((r) => {
                            const spanStart = r.pointer?.startDate ?? liveRange?.start ?? '';
                            const spanEnd = r.pointer?.endDate ?? liveRange?.end ?? '';
                            const startCap = spanStart === week[r.startIdx]?.iso;
                            const endCap = spanEnd === week[r.endIdx]?.iso;
                            return (
                              <button
                                key={`${r.id}-${week[0].iso}-${laneIdx}`}
                                type="button"
                                className={`cal-ribbon${startCap ? ' is-start' : ''}${endCap ? ' is-end' : ''}${r.spotlight ? ' spotlight' : ''}${r.draft ? ' draft' : ''}`}
                                style={
                                  {
                                    '--ribbon-color': r.color,
                                    gridColumn: `${r.startIdx + 1} / ${r.endIdx + 2}`,
                                  } as CSSProperties
                                }
                                title={r.title}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (r.draft || !r.pointer) return;
                                  if (r.spotlight && (r.pointer.photos?.length ?? 0) > 0) setInspect(r.pointer);
                                  else openComposer(r.pointer.startDate, r.pointer.endDate, r.pointer);
                                }}
                              >
                                <span className="cal-ribbon-label">
                                  {r.spotlight && <span aria-hidden="true">{spotlightEmoji(r.spotlightKind)} </span>}
                                  {r.title}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="month-cal-legend">
          <span>
            Drag days for a range ribbon · ⭐ spotlight keepsakes · 📌 priority · 📝 plan · ◐ in progress · ✅ done · 🟢🔵🟡🔴 time blocks
          </span>
          <InfoTooltip content="Hover any emoji for the full text. Click a day to add events or plans. Spotlight items open a photo lightbox." align="right" />
        </div>
      </section>

      <AnimatePresence>
        {selected && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelected(null)}>
            <motion.div className="modal" {...modalMotion} onClick={(e) => e.stopPropagation()}>
              <h2 style={{ marginTop: 0 }}>📅 {dayLabel(selected)}</h2>

              {selectedPointers.length > 0 && (
                <>
                  <div className="section-label">Pointers &amp; ranges</div>
                  <div className="milestone-list" style={{ marginBottom: 12 }}>
                    {selectedPointers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`day-task-row pointer-row ${p.spotlight ? 'spotlight' : ''}`}
                        style={{ '--pc': p.color || catMeta(p.category).color } as CSSProperties}
                        onClick={() => {
                          setSelected(null);
                          if (p.spotlight && (p.photos?.length ?? 0) > 0) setInspect(p);
                          else openComposer(p.startDate, p.endDate, p);
                        }}
                      >
                        <span aria-hidden="true">{p.spotlight ? spotlightEmoji(p.spotlightKind) : catMeta(p.category).emoji}</span>
                        <span className="todo-title" style={{ cursor: 'pointer' }}>
                          {p.title}
                          {p.kind === 'range' && (
                            <span className="muted" style={{ fontSize: 12, marginLeft: 6 }}>
                              {p.startDate.slice(5)} → {p.endDate.slice(5)}
                            </span>
                          )}
                        </span>
                        {(p.photos?.length ?? 0) > 0 && (
                          <span className="cal-photo-badge mini">
                            {p.photos!.slice(0, 3).map((ph) => (
                              <img key={ph.id} src={ph.dataUrl} alt="" style={{ objectPosition: ph.objectPosition || '50% 50%' }} />
                            ))}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="section-label">Events &amp; plans</div>
              {selectedTasks.length === 0 && selectedBlocks.length === 0 && selectedPointers.length === 0 && (
                <div className="empty-note">Nothing planned for this day yet.</div>
              )}
              <div className="milestone-list" style={{ marginBottom: 12 }}>
                {selectedTasks.map((task) => (
                  <DayTaskRow
                    key={task.id}
                    task={task}
                    onPatch={(patch) => patchTask.mutate({ id: task.id, patch })}
                    onDelete={() => deleteTask.mutate(task.id)}
                  />
                ))}
              </div>

              <div className="todo-add" style={{ marginBottom: 14 }}>
                <input
                  type="text"
                  value={draft}
                  aria-label={`New event for ${selected}`}
                  placeholder="Add an event or plan…"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitDraft();
                  }}
                />
                <button className="btn btn-primary btn-small" onClick={submitDraft} disabled={!draft.trim() || createTask.isPending}>
                  + Add
                </button>
              </div>

              {selectedBlocks.length > 0 && (
                <>
                  <div className="section-label">Time blocks</div>
                  <div className="milestone-list" style={{ marginBottom: 12 }}>
                    {selectedBlocks.map((b) => (
                      <div key={b.id} className="day-task-row" style={{ background: 'var(--bg-softer)' }}>
                        <span aria-hidden="true">{BLOCK_EMOJI[b.category]}</span>
                        <span className="todo-title" style={{ cursor: 'default' }}>
                          {b.title}
                        </span>
                        <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                          {b.startTime}
                          {b.endTime ? `–${b.endTime}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link className="btn" to={`/day/${selected}`}>
                    Open full day →
                  </Link>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      const day = selected;
                      setSelected(null);
                      openComposer(day!, day!);
                    }}
                  >
                    + Pointer
                  </button>
                </div>
                <button className="btn" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {composer && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setComposer(null)}>
            <RangeComposer
              draft={composer}
              onChange={(patch) => setComposer((c) => (c ? { ...c, ...patch } : c))}
              onSave={saveComposer}
              onCancel={() => setComposer(null)}
              onDelete={composer.editingId ? deleteComposer : undefined}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {inspect && (
          <SpotlightLightbox
            pointer={inspect}
            onClose={() => setInspect(null)}
            onEdit={() => {
              const p = inspect;
              setInspect(null);
              openComposer(p.startDate, p.endDate, p);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
