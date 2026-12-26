import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { useSaveSetting, useSettings, type AppSettings } from '../../api/settings';
import { RollNum } from '../../components/RollNum';

const HINTS_KEY = 'rr-hints';

/**
 * Dashboard Track strip: uniform icon + label + tabular progress chips,
 * with Customize picker for which counters to show. Values live in
 * `daily_entries.counters` (backup-friendly).
 */

type Counters = Record<string, number>;
type EntryRow = { counters?: Counters | null };

/** The full set — the ⚙️ picker toggles which of these are shown (order = display order). */
export const WIDGETS = [
  { id: 'water', emoji: '💧', name: 'Water' },
  { id: 'steps', emoji: '🚶', name: 'Steps' },
  { id: 'study', emoji: '📚', name: 'Study' },
  { id: 'meds', emoji: '💊', name: 'Medicines' },
  { id: 'chores', emoji: '🧹', name: 'Chores' },
  { id: 'jobs', emoji: '📝', name: 'Job applications' },
  { id: 'gratitude', emoji: '🙏', name: 'Gratitude' },
  { id: 'sleep', emoji: '💤', name: 'Sleep' },
  { id: 'reading', emoji: '📖', name: 'Reading' },
  { id: 'outside', emoji: '🌳', name: 'Time outside' },
] as const;
type WidgetId = (typeof WIDGETS)[number]['id'];
const ALL_IDS: WidgetId[] = WIDGETS.map((w) => w.id);

/**
 * What shows until the user saves their own pick: the original starter set.
 * The newer widgets (🙏💤📖🌳) are opt-in from the picker, so adding them
 * never crowds a dashboard that was happy with six.
 */
const DEFAULT_IDS: WidgetId[] = ['water', 'steps', 'study', 'meds', 'chores', 'jobs'];

/** Fixed goals for the set (visual targets — going over shows a badge). */
const GOALS = {
  water: 8,
  steps: 10_000,
  study: 120,
  meds: 3,
  chores: 5,
  jobs: 10,
  gratitude: 3,
  sleep: 480,
  reading: 30,
  outside: 120,
} as const;

const fmtStudy = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min}m`);

export function CounterWidgets({ date }: { date: string }) {
  const qc = useQueryClient();
  const { data: row } = useQuery<EntryRow | null>({
    queryKey: ['daily-counters', date],
    queryFn: () => api.get(`/daily-entries/${date}`),
  });
  const counters: Counters = row?.counters ?? {};

  /* ---------- which widgets are shown (⚙️ picker, persisted in settings) ---------- */
  const { data: settings } = useSettings();
  const saveSetting = useSaveSetting();
  const [pickerOpen, setPickerOpen] = useState(false);
  const stored = settings?.widgets;
  // keep only ids that still exist (settings can outlive a widget), fall back to the starter set
  const picked = (stored ?? []).filter((id): id is WidgetId => (ALL_IDS as readonly string[]).includes(id));
  const enabled: string[] = picked.length > 0 ? picked : DEFAULT_IDS;
  const show = (id: WidgetId) => enabled.includes(id);

  const toggle = (id: WidgetId) => {
    // read the LATEST list from the query cache: four quick ticks in one frame
    // must not each recompute from the same stale render and clobber each other
    const cached = qc.getQueryData<AppSettings>(['settings'])?.widgets;
    const base = (cached ?? []).filter((x): x is WidgetId => (ALL_IDS as readonly string[]).includes(x));
    const from = base.length > 0 ? base : DEFAULT_IDS;
    const next = from.includes(id) ? from.filter((x) => x !== id) : ALL_IDS.filter((x) => from.includes(x) || x === id); // keep display order
    if (next.length === 0) {
      toast.error('Keep at least one widget to track');
      return;
    }
    // optimistic: flip the checkbox immediately, roll back if the save fails
    qc.setQueryData<AppSettings>(['settings'], (old) => ({ ...(old ?? {}), widgets: next }));
    saveSetting.mutate(
      { key: 'widgets', value: next },
      {
        onError: () => {
          qc.invalidateQueries({ queryKey: ['settings'] });
          toast.error('Could not save your widget choice');
        },
      },
    );
  };

  // close the picker on outside click / Escape
  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.cw-gear')) setPickerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  // the full 10-option list can outgrow the space below the gear card —
  // flip the popover upward instead of running off the bottom of the window
  const pickerRef = useRef<HTMLDivElement>(null);
  const [flipUp, setFlipUp] = useState(false);
  useEffect(() => {
    if (!pickerOpen) return;
    const el = pickerRef.current;
    const gear = el?.closest('.cw-gear');
    if (!el || !gear) return;
    // measure against the gear card (position-independent): would the popover,
    // placed below as CSS defaults, run past the bottom of the window?
    const fit = () => setFlipUp(gear.getBoundingClientRect().bottom + 8 + el.offsetHeight > window.innerHeight - 8);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [pickerOpen]);

  /* ---------- 💡 hints: one-line “tap to log” on empty chips ---------- */
  const [hints, setHints] = useState(() => {
    try {
      return localStorage.getItem(HINTS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleHints = () => {
    setHints((v) => {
      try {
        localStorage.setItem(HINTS_KEY, v ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

  /* ---------- one brief 400ms glow when a tracker crosses its goal ---------- */
  const [pulses, setPulses] = useState<ReadonlySet<string>>(new Set());
  const pulseTimers = useRef<Record<string, number>>({});
  useEffect(
    () => () => {
      Object.values(pulseTimers.current).forEach((t) => window.clearTimeout(t));
    },
    [],
  );
  const firePulse = (key: string) => {
    setPulses((s) => new Set(s).add(key));
    if (pulseTimers.current[key]) window.clearTimeout(pulseTimers.current[key]);
    pulseTimers.current[key] = window.setTimeout(() => {
      setPulses((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
    }, 460);
  };

  const save = useMutation({
    /** Merge only the changed keys — the server does an atomic `jsonb ||`. */
    mutationFn: (patch: Counters) => api.put(`/daily-entries/${date}/counters`, { counters: patch }),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ['daily-counters', date] });
      const prev = qc.getQueryData<EntryRow | null>(['daily-counters', date]);
      qc.setQueryData<EntryRow | null>(['daily-counters', date], (old) =>
        old
          ? { ...old, counters: { ...(old.counters ?? {}), ...patch } }
          : { counters: patch },
      );
      return { prev };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(['daily-counters', date], ctx.prev);
      toast.error('Could not save widget');
    },
    onSuccess: () => {
      // 🔗 the server mirrors widget changes into linked habit logs
      qc.invalidateQueries({ queryKey: ['habit-logs'] });
      qc.invalidateQueries({ queryKey: ['habit-stats'] });
      qc.invalidateQueries({ queryKey: ['habit-history'] });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['daily-counters', date] }),
  });

  /** Latest counters straight from the cache (clicks can land between renders). */
  const current = (): Counters => qc.getQueryData<EntryRow | null>(['daily-counters', date])?.counters ?? counters;

  /** Merge a patch into today's counters. */
  const patch = (p: Counters) => save.mutate(p);
  /** Add/subtract from one counter (never below 0); glows when it crosses the goal. */
  const bump = (key: keyof typeof GOALS, delta: number) => {
    const cur = current();
    const before = cur[key] ?? 0;
    const next = Math.max(0, before + delta);
    if (before < GOALS[key] && next >= GOALS[key]) firePulse(key);
    patch({ [key]: next });
  };
  const valueOf = (id: WidgetId) => counters[id] ?? 0;

  const formatValue = (id: WidgetId, v: number) => {
    if (id === 'steps') return v.toLocaleString();
    if (id === 'study' || id === 'reading' || id === 'outside' || id === 'sleep') return fmtStudy(v);
    return String(v);
  };

  const bumpStep: Record<WidgetId, number> = {
    water: 1,
    steps: 1000,
    study: 30,
    meds: 1,
    chores: 1,
    jobs: 1,
    gratitude: 1,
    sleep: 30,
    reading: 10,
    outside: 15,
  };

  return (
    <div className="track-strip" aria-label="Daily trackers">
      <div className="track-strip-head">
        <span className="track-strip-label">Track</span>
        <div className="track-strip-actions cw-gear">
          <button
            type="button"
            className="ui-add-btn"
            aria-pressed={hints}
            title="Show one-line hints on empty trackers"
            onClick={toggleHints}
          >
            {hints ? '💡 Hints on' : '💡 Hints'}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-ghost ui-btn-sm"
            aria-expanded={pickerOpen}
            aria-haspopup="true"
            onClick={() => setPickerOpen((v) => !v)}
          >
            Customize
          </button>
          {pickerOpen && (
            <div ref={pickerRef} className={`cw-picker ${flipUp ? 'up' : ''}`} role="group" aria-label="Choose which widgets to track">
              <div className="cw-picker-title">Show on your dashboard</div>
              {WIDGETS.map((w) => (
                <label className="cw-opt" key={w.id}>
                  <input type="checkbox" checked={show(w.id)} onChange={() => toggle(w.id)} />
                  <span aria-hidden="true">{w.emoji}</span>
                  <span className="cw-opt-name">{w.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="track-strip-grid" style={{ '--cw-cols': Math.max(enabled.length, 1) } as CSSProperties}>
        {WIDGETS.filter((w) => show(w.id)).map((w) => {
          const v = valueOf(w.id);
          const goal = GOALS[w.id];
          const pct = Math.min(100, Math.round((v / goal) * 100));
          const done = v >= goal;
          return (
            <div key={w.id} className={`track-chip ${done ? 'done' : ''} ${pulses.has(w.id) ? 'goal-pulse' : ''}`}>
              <button
                type="button"
                className="track-chip-main"
                aria-label={`Add ${w.name} (currently ${formatValue(w.id, v)} of ${formatValue(w.id, goal)})`}
                onClick={() => bump(w.id, bumpStep[w.id])}
              >
                <span className="track-chip-icon" aria-hidden="true">
                  {w.emoji}
                </span>
                <span className="track-chip-meta">
                  <span className="track-chip-name">{w.name}</span>
                  <span className="track-chip-progress tabular-nums">
                    <RollNum value={v}>{formatValue(w.id, v)}</RollNum>
                    <span className="track-chip-goal"> / {formatValue(w.id, goal)}</span>
                  </span>
                </span>
                <span className="track-chip-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </span>
              </button>
              <div className="track-chip-controls">
                <button type="button" className="cw-btn" aria-label={`Decrease ${w.name}`} onClick={() => bump(w.id, -bumpStep[w.id])}>
                  −
                </button>
                <button type="button" className="cw-btn" aria-label={`Increase ${w.name}`} onClick={() => bump(w.id, bumpStep[w.id])}>
                  +
                </button>
              </div>
              {hints && v === 0 && <div className="track-chip-hint">Tap to log</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
