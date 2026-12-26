import { InfoTooltip } from '../../components/InfoTooltip';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { addDays, parseISODate, toISODate } from '../../api/dates';
import { Icon } from '../../components/Icon';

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
type PriorityTask = { id: string; title: string; isPriority: boolean };

const DAY_MIN = 24 * 60;
const DAY_START = 7; // daytime viewport opens around 07:00–19:00
const HOURS_KEY = 'rr-week-hours';
const DENSITY_KEY = 'rr-week-density';
const SLOT_MIN = 15; // 15-minute row tracks → accurate start times + auto-growing slots
const SLOTS_PER_HOUR = 60 / SLOT_MIN;
const TOTAL_SLOTS = 24 * SLOTS_PER_HOUR;
const SLOT_H = { compact: 12, expanded: 17 } as const; // 48px / 68px per hour minimum
type Density = keyof typeof SLOT_H;

const pad = (n: number) => `${n}`.padStart(2, '0');
const parseTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const fmtTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const fmtDuration = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
};

const DOW_SHORT = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const MON_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

const KIND_OPTIONS = [
  { id: 'PLANNED', label: '🗓️ Planned' },
  { id: 'ACTUAL', label: '✅ Actual' },
] as const;

const CATEGORY_OPTIONS = [
  { id: 'PRODUCTIVE', label: '🟢 Productive' },
  { id: 'NEUTRAL', label: '🟡 Neutral' },
  { id: 'REST', label: '🔵 Rest' },
  { id: 'WASTE', label: '🔴 Wasted' },
] as const;

const CATEGORY_PILL: Record<TimeBlock['category'], { emoji: string; label: string }> = {
  PRODUCTIVE: { emoji: '🟢', label: 'Productive' },
  NEUTRAL: { emoji: '🟡', label: 'Neutral' },
  REST: { emoji: '🔵', label: 'Rest' },
  WASTE: { emoji: '🔴', label: 'Wasted' },
};

const selectStyle = { padding: 7, borderRadius: 9, border: 0, background: 'var(--bg-softer)', fontSize: 13 };

type PlacedEvent = {
  block: TimeBlock;
  start: number;
  end: number;
  duration: string;
  startSlot: number;
  spanSlots: number;
  /** Offset from the start of an overlapping group, in 15-minute slots. */
  offsetSlots: number;
};

type PlacedGroup = {
  key: string;
  startSlot: number;
  spanSlots: number;
  events: PlacedEvent[];
};

/** Size each event to its real time range and stack overlapping events vertically
 *  at full day-column width so long titles never get squeezed or clipped. */
function placeDayEvents(list: TimeBlock[]): PlacedGroup[] {
  const sized = list
    .map((block) => {
      const start = Math.min(parseTime(block.startTime), DAY_MIN - SLOT_MIN);
      const rawEnd = block.endTime ? parseTime(block.endTime) : start + 60;
      const end = rawEnd > start ? Math.min(rawEnd, DAY_MIN) : DAY_MIN;
      const minutes = Math.max(60, end - start); // never shorter than one hour on the grid
      const startSlot = Math.floor(start / SLOT_MIN);
      const spanSlots = Math.min(TOTAL_SLOTS - startSlot, Math.max(SLOTS_PER_HOUR, Math.ceil(minutes / SLOT_MIN)));
      return { block, start, end: start + minutes, duration: fmtDuration(end - start), startSlot, spanSlots, offsetSlots: 0 };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const groups: PlacedGroup[] = [];
  let cluster: PlacedEvent[] = [];
  let clusterEnd = -1;

  const flush = () => {
    if (!cluster.length) return;
    const firstSlot = cluster[0].startSlot;
    const lastSlot = Math.max(...cluster.map((e) => e.startSlot + e.spanSlots));
    groups.push({
      key: cluster.map((e) => e.block.id).join(':'),
      startSlot: firstSlot,
      spanSlots: Math.min(TOTAL_SLOTS - firstSlot, lastSlot - firstSlot),
      events: cluster.map((e) => ({ ...e, offsetSlots: e.startSlot - firstSlot })),
    });
    cluster = [];
    clusterEnd = -1;
  };

  for (const e of sized) {
    if (cluster.length && e.start >= clusterEnd) flush();
    cluster.push(e);
    clusterEnd = Math.max(clusterEnd, e.end);
  }
  flush();
  return groups;
}

/* ---------------------------------------------------------- event modal */

function EventModal({
  block,
  date,
  hour,
  onSave,
  onDelete,
  onClose,
}: {
  block?: TimeBlock;
  date: string;
  hour?: number;
  onSave: (payload: Record<string, unknown>) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(block?.title ?? '');
  const [kind, setKind] = useState<string>(block?.kind ?? 'PLANNED');
  const [category, setCategory] = useState<string>(block?.category ?? 'PRODUCTIVE');
  const [startTime, setStartTime] = useState(block?.startTime ?? `${pad(hour ?? 0)}:00`);
  const [endTime, setEndTime] = useState(block?.endTime ?? (hour != null && hour < 23 ? `${pad(hour + 1)}:00` : ''));

  const save = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const payload: Record<string, unknown> = block
      ? { title: trimmed, kind, category, startTime, endTime: endTime || null }
      : { date, kind, title: trimmed, startTime, endTime: endTime || undefined, category };
    onSave(payload);
  };

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="modal"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0 }}>{block ? '✏️ Edit event' : `➕ New event · ${MON_DAY.format(parseISODate(date))}`}</h2>
        <div className="field">
          <label>Title</label>
          <input
            type="text"
            value={title}
            autoFocus
            placeholder="What is happening?"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
            }}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="field">
            <label>Start</label>
            <input type="time" step={60} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="field">
            <label>End (optional)</label>
            <input type="time" step={60} value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <div className="field">
            <label>Kind</label>
            <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: '100%', ...selectStyle }}>
              {KIND_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: '100%', ...selectStyle }}>
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {block && onDelete && (
              <button className="btn" onClick={onDelete} style={{ color: '#b0525f' }}>
                🗑 Delete
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={!title.trim()}>
              {block ? 'Save' : 'Add event'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------- week calendar */

export function WeekCalendar({
  weekStart,
  priorityByDate,
}: {
  weekStart: string;
  priorityByDate: Record<string, PriorityTask>;
}) {
  const qc = useQueryClient();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(parseISODate(weekStart), i)), [weekStart]);
  const to = toISODate(days[6]);
  const today = toISODate(new Date());

  const { data: blocks = [] } = useQuery<TimeBlock[]>({
    queryKey: ['time-blocks-range', weekStart],
    queryFn: () => api.get(`/time-blocks?from=${weekStart}&to=${to}`),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['time-blocks-range'] });
    qc.invalidateQueries({ queryKey: ['time-blocks'] });
  };
  const createBlock = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/time-blocks', payload),
    onSuccess: invalidate,
    onError: () => toast.error('Could not add event'),
  });
  const patchBlock = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => api.patch(`/time-blocks/${id}`, patch),
    onSuccess: invalidate,
    onError: () => {
      toast.error('Could not update event');
      invalidate();
    },
  });
  const deleteBlock = useMutation({
    mutationFn: (id: string) => api.del(`/time-blocks/${id}`),
    onSuccess: invalidate,
    onError: () => {
      toast.error('Could not delete event');
      invalidate();
    },
  });

  const [dragId, setDragId] = useState<string | null>(null);
  const [overCell, setOverCell] = useState<string | null>(null);
  const [editing, setEditing] = useState<TimeBlock | null>(null);
  const [creating, setCreating] = useState<{ date: string; hour: number } | null>(null);
  const [fullDay, setFullDay] = useState(() => {
    try {
      return localStorage.getItem(HOURS_KEY) === '24h';
    } catch {
      return false;
    }
  });
  const [density, setDensity] = useState<Density>(() => {
    try {
      return localStorage.getItem(DENSITY_KEY) === 'expanded' ? 'expanded' : 'compact';
    } catch {
      return 'compact';
    }
  });
  const [hintsOpen, setHintsOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  /* Default to the daytime viewport (07:00–19:00) rather than 00:00–10:00;
     when viewing the current week, centre near the current hour if daytime. */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (fullDay) {
      el.scrollTop = 0;
      return;
    }
    const now = new Date();
    const nowIso = toISODate(now);
    const inWeek = days.some((d) => toISODate(d) === nowIso);
    const h = now.getHours();
    const startHour = inWeek && h >= DAY_START && h <= 19 ? Math.min(Math.max(h - 4, DAY_START), 8) : DAY_START;
    el.scrollTop = Math.max(0, startHour * SLOTS_PER_HOUR * SLOT_H[density] - 4);
  }, [fullDay, density, weekStart, days]);

  const toggleFullDay = () => {
    const next = !fullDay;
    setFullDay(next);
    try {
      localStorage.setItem(HOURS_KEY, next ? '24h' : 'daytime');
    } catch {
      /* ignore */
    }
  };

  const setDensityMode = (next: Density) => {
    setDensity(next);
    try {
      localStorage.setItem(DENSITY_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const handleDrop = (iso: string, hour: number) => {
    const id = dragId;
    setDragId(null);
    setOverCell(null);
    if (!id) return;
    const block = blocks.find((b) => b.id === id);
    if (!block) return;
    const oldStart = parseTime(block.startTime);
    const newStart = hour * 60;
    if (iso === block.entryDate.slice(0, 10) && newStart === oldStart) return;

    const patch: Record<string, unknown> = { date: iso, startTime: fmtTime(newStart) };
    if (block.endTime) {
      const oldEnd = parseTime(block.endTime);
      const duration = oldEnd > oldStart ? oldEnd - oldStart : DAY_MIN - oldStart;
      patch.endTime = fmtTime(Math.max(Math.min(newStart + duration, DAY_MIN - 1), newStart + 1));
    }
    patchBlock.mutate({ id, patch });
  };

  const blocksByDay: Record<string, TimeBlock[]> = {};
  for (const b of blocks) (blocksByDay[b.entryDate.slice(0, 10)] ??= []).push(b);
  const placedByDay = useMemo(() => {
    const map: Record<string, ReturnType<typeof placeDayEvents>> = {};
    for (const [iso, list] of Object.entries(blocksByDay)) map[iso] = placeDayEvents(list);
    return map;
  }, [blocks]);

  return (
    <>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title"><span className="emoji"><Icon name="calendar" size={15} strokeWidth={2.2} /></span> Week calendar <InfoTooltip content="Drag an event to another time or day to reschedule · click an event to edit · click any empty hour to add. Dashed stripe = planned, solid = actual." /></h2>
          </div>
          <div className="week-cal-tools">
            <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{blocks.length} events</span>
            <div className="density-switch" role="group" aria-label="Calendar density">
              <button
                type="button"
                className={density === 'compact' ? 'active' : ''}
                aria-pressed={density === 'compact'}
                onClick={() => setDensityMode('compact')}
              >
                Compact
              </button>
              <button
                type="button"
                className={density === 'expanded' ? 'active' : ''}
                aria-pressed={density === 'expanded'}
                onClick={() => setDensityMode('expanded')}
              >
                Expanded
              </button>
            </div>
            <button
              type="button"
              className="week-cal-toggle"
              aria-pressed={fullDay}
              onClick={toggleFullDay}
              title={fullDay ? 'Show daytime hours (07:00–19:00)' : 'Show all 24 hours'}
            >
              <Icon name="clock" size={13} strokeWidth={2.2} />
              {fullDay ? 'Full 24h' : 'Daytime 07–19'}
            </button>
            <button
              type="button"
              className="week-cal-hints-btn"
              aria-expanded={hintsOpen}
              onClick={() => setHintsOpen((v) => !v)}
              title="Drag & click hints"
            >
              ? Hints
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {hintsOpen && (
            <motion.div
              className="week-cal-hints"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="hint-text">
                Drag an event to another time or day to reschedule · click an event to edit · click any empty hour to add.
                Dashed stripe = planned, solid = actual.
              </span>
              <span className="hint-legend">
                {CATEGORY_OPTIONS.map((o) => (
                  <span key={o.id} className={`hint-pill cat-${o.id}`}>{o.label}</span>
                ))}
              </span>
              <button type="button" className="hint-close" aria-label="Dismiss hints" onClick={() => setHintsOpen(false)}>✕</button>
            </motion.div>
          )}
        </AnimatePresence>

        {blocks.length === 0 && (
          <div className="empty-note">🗓️ No events this week yet — click any hour cell to add one. 📌 daily priorities appear in each day’s header.</div>
        )}

        <div className={`week-cal-scroll density-${density} ${fullDay ? 'full-day' : ''}`} ref={scrollRef}>
          <div className="week-cal-inner">
            <div className="week-cal-head">
              <div className="week-cal-corner" aria-hidden="true" />
              {days.map((d) => {
                const iso = toISODate(d);
                const priority = priorityByDate[iso];
                return (
                  <Link
                    key={iso}
                    to={`/day/${iso}`}
                    className={`week-cal-dayhead ${iso === today ? 'today' : ''}`}
                    title={priority ? `📌 ${priority.title} — open this day` : `Open ${iso}`}
                  >
                    <div className="week-cal-dow">{DOW_SHORT.format(d)}</div>
                    <div className="week-cal-date">{MON_DAY.format(d)}</div>
                    {priority && <div className="week-cal-priority">📌 {priority.title}</div>}
                  </Link>
                );
              })}
            </div>

            <div className="week-cal-body">
              <div className="week-cal-gutter" aria-hidden="true">
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="week-cal-hour-label" style={{ gridRow: `${h * SLOTS_PER_HOUR + 1} / span ${SLOTS_PER_HOUR}` }}>
                    {pad(h)}:00
                  </div>
                ))}
              </div>

              {days.map((d) => {
                const iso = toISODate(d);
                const groups = placedByDay[iso] ?? [];
                return (
                  <div key={iso} className="week-cal-day">
                    {Array.from({ length: 24 }, (_, h) => (
                      <div
                        key={h}
                        className={`week-cal-hour ${overCell === `${iso}:${h}` ? 'over' : ''}`}
                        style={{ gridRow: `${h * SLOTS_PER_HOUR + 1} / span ${SLOTS_PER_HOUR}` }}
                        role="button"
                        tabIndex={-1}
                        aria-label={`Add event on ${iso} at ${pad(h)}:00`}
                        title={`Add an event at ${pad(h)}:00`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          setOverCell(`${iso}:${h}`);
                        }}
                        onDragLeave={() => setOverCell((c) => (c === `${iso}:${h}` ? null : c))}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDrop(iso, h);
                        }}
                        onClick={() => setCreating({ date: iso, hour: h })}
                      />
                    ))}
                    {groups.map((group) => (
                      <div
                        key={group.key}
                        className={`cal-event-stack ${group.events.length > 1 ? 'stacked' : ''}`}
                        style={{ gridRow: `${group.startSlot + 1} / span ${group.spanSlots}` }}
                      >
                        {group.events.map(({ block, duration, offsetSlots }) => {
                          const pill = CATEGORY_PILL[block.category] ?? CATEGORY_PILL.NEUTRAL;
                          return (
                            <div
                              key={block.id}
                              className={`cal-event cat-${block.category} ${block.kind === 'PLANNED' ? 'kind-planned' : ''} ${dragId === block.id ? 'dragging' : ''}`}
                              style={offsetSlots ? { marginTop: `calc(${offsetSlots} * (var(--slot-h) + 1px))` } : undefined}
                              draggable
                              title={`${block.title} · ${block.startTime}${block.endTime ? `–${block.endTime}` : ''} (${duration}, ${pill.label}, ${block.kind.toLowerCase()}) — drag to reschedule, click to edit`}
                              onDragStart={(e) => {
                                e.dataTransfer.setData('text/plain', block.id);
                                e.dataTransfer.effectAllowed = 'move';
                                setDragId(block.id);
                              }}
                              onDragEnd={() => {
                                setDragId(null);
                                setOverCell(null);
                              }}
                              onClick={() => setEditing(block)}
                            >
                              <span className="cal-event-top">
                                <span className="cal-event-time">{block.startTime}{block.endTime ? `–${block.endTime}` : ''}</span>
                                <span className="cal-event-dur">{duration}</span>
                              </span>
                              <span className="cal-event-title">{block.title}</span>
                              <span className="cal-event-meta">
                                <span className="cal-event-pill">{pill.emoji} {pill.label}</span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

      </section>

      <AnimatePresence>
        {editing && (
          <EventModal
            key="edit"
            block={editing}
            date={editing.entryDate.slice(0, 10)}
            onSave={(payload) => {
              patchBlock.mutate(
                { id: editing.id, patch: payload },
                { onSuccess: () => setEditing(null) },
              );
            }}
            onDelete={() =>
              deleteBlock.mutate(editing.id, {
                onSuccess: () => setEditing(null),
              })
            }
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {creating && (
          <EventModal
            key="create"
            date={creating.date}
            hour={creating.hour}
            onSave={(payload) => {
              createBlock.mutate(payload, {
                onSuccess: () => setCreating(null),
              });
            }}
            onClose={() => setCreating(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
