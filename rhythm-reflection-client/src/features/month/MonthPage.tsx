import { InfoTooltip } from '../../components/InfoTooltip';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { TopBar } from '../../components/TopBar';
import { api, assetUrl } from '../../api/client';
import { addDays, currentMonthParam, formatMonthParam, parseISODate, shiftMonthParam, todayISO, toISODate } from '../../api/dates';
import { PeriodNav } from '../../components/PeriodNav';
import {
  HABIT_GRAPH_OPTIONS,
  HABIT_GRAPH_STORAGE_KEY,
  HabitBars,
  HabitHeatmap,
  HabitLine,
  HabitRings,
  readSavedHabitGraph,
  type HabitChartKind,
  type HabitStatsData,
} from './HabitCharts';
import { useDebounced } from '../../hooks/useDebounced';
import { ReflectList, splitList, toStringArray, type ReflectItem } from '../reflect/ReflectList';
import {
  EMOJI_CHOICES,
  MILESTONE_COLORS,
  MilestoneRow,
} from '../milestones/MilestoneRow';
import { useMilestones } from '../milestones/useMilestones';
import { SectionTabs } from '../../components/SectionTabs';
import { RichTextarea } from '../../components/RichTextarea';
import { HabitFormModal } from '../habits/HabitForm';
import { LibraryTab } from './LibraryTab';
import { MonthCalendar } from './MonthCalendar';
import { Bookshelf } from './Bookshelf';
import { Icon } from '../../components/Icon';

const MONTH_TABS = [
  { id: 'calendar', icon: <Icon name="calendar" size={14} strokeWidth={2.2} />, label: 'Calendar' },
  { id: 'goals', icon: <Icon name="target" size={14} strokeWidth={2.2} />, label: 'Goals' },
  { id: 'habits', icon: <Icon name="check-circle" size={14} strokeWidth={2.2} />, label: 'Habits' },
  { id: 'reflect', icon: <Icon name="pencil" size={14} strokeWidth={2.2} />, label: 'Reflect' },
  { id: 'library', icon: <Icon name="book" size={14} strokeWidth={2.2} />, label: 'Library' },
] as const;
type MonthTab = (typeof MONTH_TABS)[number]['id'];

type Habit = { id: string; name: string; type: 'CHECKBOX' | 'NUMERIC'; targetValue: number | null; unit: string | null; color: string | null };
type HabitLog = { id: string; habitId: string; logDate: string; valueNumeric: number | null; isDone: boolean; note: string | null };
type Asset = { id: string; fileName: string; captionMemory: string; capturedDate: string | null; monthRef: string | null };
type DayPhoto = {
  entryDate: string;
  photo: string;
  photoCaption: string | null;
  photoEmoji: string | null;
  photoFeeling: string | null;
};
type WeeklyReview = { id: string; weekStart: string; focus: string; wins: string; lessons: string };
type MonthlyReview = { id?: string; month: string; focus: string; wins: unknown; lessons: unknown };

type HabitPatch = { valueNumeric?: number | null; isDone?: boolean };

const modalMotion = {
  initial: { opacity: 0, scale: 0.96, y: 12 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: 8 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

/* ------------------------------------------------ numeric habit day cell */

/** Numeric habit cell: tick to count the day as done, or type a value if you want. */
function MonthNumericCell({
  label,
  log,
  target,
  onToggle,
  onValue,
}: {
  label: string;
  log?: HabitLog;
  target: number;
  onToggle: () => void;
  onValue: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState(log?.valueNumeric != null ? String(log.valueNumeric) : '');

  useEffect(() => {
    setDraft(log?.valueNumeric != null ? String(log.valueNumeric) : '');
  }, [log?.valueNumeric]);

  const done = Boolean(log?.isDone);

  const commit = () => {
    if (draft === '') {
      if (log?.valueNumeric != null) onValue(null);
      return;
    }
    const value = Number(draft);
    if (Number.isNaN(value) || value < 0) return;
    if (value === log?.valueNumeric) return;
    onValue(value);
  };

  return (
    <div className="habit-cell-pair">
      <button
        type="button"
        className={`habit-dot-check ${done ? 'done' : ''}`}
        aria-label={done ? `${label}: mark as not done` : `${label}: mark as done`}
        aria-pressed={done}
        title={done ? 'Done — click to undo' : `Mark done (target ${target})`}
        onClick={onToggle}
      >
        {done ? '✓' : ''}
      </button>
      <input
        className={`habit-cell-input ${draft !== '' ? 'has-value' : ''}`}
        type="number"
        min={0}
        value={draft}
        placeholder=""
        title="Type today's number (optional)"
        aria-label={`${label} value (optional)`}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------- month page */

export function MonthPage() {
  const { month: monthParam = 'current' } = useParams();
  const month = monthParam === 'current' ? currentMonthParam() : monthParam;
  const [tab, setTab] = useState<MonthTab>('calendar');
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${`${daysInMonth}`.padStart(2, '0')}`;
  const weekFrom = toISODate(addDays(parseISODate(from), -6));
  const qc = useQueryClient();

  const { data: habits = [] } = useQuery<Habit[]>({ queryKey: ['habits'], queryFn: () => api.get('/habits') });
  const { data: logs = [] } = useQuery<HabitLog[]>({
    queryKey: ['habit-logs', from, to],
    queryFn: () => api.get(`/habit-logs?from=${from}&to=${to}`),
  });
  const { data: assets = [] } = useQuery<Asset[]>({ queryKey: ['assets', month], queryFn: () => api.get(`/assets?month=${month}`) });
  const { data: dayPhotos = [] } = useQuery<DayPhoto[]>({
    queryKey: ['daily-photos', from],
    queryFn: () => api.get(`/daily-entries/photos?from=${from}&to=${to}`),
  });
  const { data: stats } = useQuery<HabitStatsData>({
    queryKey: ['habit-stats', month],
    queryFn: () => api.get(`/habits/stats?month=${month}`),
  });
  const [graph, setGraph] = useState<HabitChartKind>(readSavedHabitGraph);
  const chooseGraph = (kind: HabitChartKind) => {
    setGraph(kind);
    try {
      window.localStorage.setItem(HABIT_GRAPH_STORAGE_KEY, kind);
    } catch {
      /* ignore */
    }
  };

  /* ---------- weekly reviews feeding the monthly wins / lessons ---------- */
  const { data: weeklyReviews = [] } = useQuery<WeeklyReview[]>({
    queryKey: ['weekly-reviews', 'month', month],
    queryFn: () => api.get(`/weekly-reviews?from=${weekFrom}&to=${to}`),
  });
  // Each week belongs to the month that holds most of its days (the month of its Thursday),
  // so a Mon–Sun week that straddles a month boundary is listed once, in the right month.
  const sortedWeekly = [...weeklyReviews]
    .filter((w) => {
      const thursday = toISODate(addDays(parseISODate(w.weekStart.slice(0, 10)), 3));
      return thursday >= from && thursday <= to;
    })
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  const weekWins: ReflectItem[] = sortedWeekly.flatMap((w) =>
    splitList(w.wins).map((text, i) => ({ text, weekStart: w.weekStart.slice(0, 10), key: `${w.id}-win-${i}` })),
  );
  const weekLessons: ReflectItem[] = sortedWeekly.flatMap((w) =>
    splitList(w.lessons).map((text, i) => ({ text, weekStart: w.weekStart.slice(0, 10), key: `${w.id}-lesson-${i}` })),
  );

  /* ---------- monthly focus + review (autosaved) ---------- */
  const { data: monthlyReview } = useQuery<MonthlyReview | null>({
    queryKey: ['monthly-review', month],
    queryFn: () => api.get(`/monthly-reviews/${month}`),
  });
  const [focusDraft, setFocusDraft] = useState('');
  const [myWins, setMyWins] = useState<string[]>([]);
  const [myLessons, setMyLessons] = useState<string[]>([]);
  const loadedMonth = useRef<string | null>(null);

  useEffect(() => {
    loadedMonth.current = null;
    setFocusDraft('');
    setMyWins([]);
    setMyLessons([]);
  }, [month]);

  useEffect(() => {
    if (monthlyReview === undefined || loadedMonth.current === month) return;
    loadedMonth.current = month;
    setFocusDraft(monthlyReview?.focus ?? '');
    setMyWins(toStringArray(monthlyReview?.wins));
    setMyLessons(toStringArray(monthlyReview?.lessons));
  }, [month, monthlyReview]);

  const saveMonthly = useMutation({
    mutationFn: (payload: { focus?: string; wins?: string[]; lessons?: string[] }) =>
      api.put(`/monthly-reviews/${month}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['monthly-review', month] }),
    onError: () => {
      toast.error('Could not save monthly review');
      loadedMonth.current = null;
      qc.invalidateQueries({ queryKey: ['monthly-review', month] });
    },
  });
  const saveFocus = useDebounced((focus: string) => saveMonthly.mutate({ focus }), 700);
  const updateFocus = (value: string) => {
    setFocusDraft(value);
    saveFocus(value);
  };

  const changeWins = (next: string[]) => {
    setMyWins(next);
    saveMonthly.mutate({ wins: next });
  };
  const addWin = (text: string) => changeWins([...myWins, text]);
  const removeWin = (index: number) => changeWins(myWins.filter((_, i) => i !== index));
  const keepWin = (text: string) => {
    if (!myWins.includes(text)) changeWins([...myWins, text]);
  };

  const changeLessons = (next: string[]) => {
    setMyLessons(next);
    saveMonthly.mutate({ lessons: next });
  };
  const addLesson = (text: string) => changeLessons([...myLessons, text]);
  const removeLesson = (index: number) => changeLessons(myLessons.filter((_, i) => i !== index));
  const keepLesson = (text: string) => {
    if (!myLessons.includes(text)) changeLessons([...myLessons, text]);
  };

  /* ---------- monthly milestones (emoji, colours, priority order) ---------- */
  const msKey = ['milestones', 'month', month] as const;
  const {
    milestones,
    newMilestone,
    setNewMilestone,
    newColor,
    setNewColor,
    emojiOpen,
    setEmojiOpen,
    createMilestone,
    addMilestone,
    toggleMilestone,
    progressMilestone,
    renameMilestone,
    recolorMilestone,
    removeMilestone,
    moveMilestone,
    pickEmoji,
    milestonesDone,
  } = useMilestones({
    queryKey: msKey,
    listUrl: `/milestones?horizon=MONTH&periodDate=${from}`,
    createBody: { horizon: 'MONTH', periodDate: from },
  });

  /* ---------- habits ---------- */
  const logMutation = useMutation({
    mutationFn: ({ habitId, date, patch }: { habitId: string; date: string; patch: HabitPatch }) =>
      api.put(`/habits/${habitId}/logs/${date}`, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['habit-logs'] });
      qc.invalidateQueries({ queryKey: ['habit-stats'] });
      // 🔗 the server mirrors linked habit logs into the dashboard counters
      qc.invalidateQueries({ queryKey: ['daily-counters'] });
    },
    onError: () => toast.error('Could not save habit log'),
  });

  // ➕/✏️ habit create + edit modal (undefined = closed, null = new)
  const [habitForm, setHabitForm] = useState<Habit | null | undefined>(undefined);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [memory, setMemory] = useState('');
  const [capturedDate, setCapturedDate] = useState(from);

  const logMap: Record<string, HabitLog> = {};
  for (const l of logs) logMap[`${l.habitId}:${l.logDate?.slice(0, 10)}`] = l;

  /* ---------- habit tracker helpers: today's column + weekday labels ---------- */
  const todayKey = todayISO();
  const dowOf = (day: number) => new Date(Date.UTC(y, m - 1, day)).getUTCDay();
  const DOW_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DOW_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const [uploading, setUploading] = useState(false);
  const upload = async () => {
    if (!uploadFile || uploading) return;
    const fd = new FormData();
    fd.append('file', uploadFile);
    fd.append('captionMemory', memory);
    fd.append('capturedDate', capturedDate);
    fd.append('monthRef', month);
    setUploading(true);
    try {
      await api.upload('/assets/upload', fd);
      setUploadOpen(false);
      setUploadFile(null);
      setMemory('');
      qc.invalidateQueries({ queryKey: ['assets', month] });
      qc.invalidateQueries({ queryKey: ['assets'] });
      toast.success('Photo memory saved 📸');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const currentMonth = currentMonthParam();
  const isCurrentMonth = month === currentMonth;
  const prevMonth = shiftMonthParam(month, -1);
  const nextMonth = shiftMonthParam(month, 1);

  return (
    <>
      <TopBar title={`Month · ${month}`} />
      <div className="content">
        <div className="page-header">
          <div>
            <div className="page-kicker page-kicker-plans"><Icon name="grid" size={13} strokeWidth={2.2} /> Month horizon</div>
            <h1 className="page-title page-title-row">{formatMonthParam(month)}<InfoTooltip content="Plan, reflect, track habits, keep your library, and collect photo memories. Step months with ← → — edit any adjacent month in place." /></h1>
          </div>
          <PeriodNav
            className="page-nav"
            prev={{ to: `/month/${prevMonth}`, ariaLabel: `Previous month, ${formatMonthParam(prevMonth)}` }}
            next={{ to: `/month/${nextMonth}`, ariaLabel: `Next month, ${formatMonthParam(nextMonth)}` }}
            current={isCurrentMonth ? null : { to: '/month/current', label: 'This month' }}
          />
        </div>

        <SectionTabs tabs={MONTH_TABS} active={tab} onChange={setTab} ariaLabel="Month sections" />

        <div className="stack">
          {tab === 'calendar' && <MonthCalendar month={month} />}

          {tab === 'goals' && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title"><span className="emoji"><Icon name="target" size={15} strokeWidth={2.2} /></span> Goals &amp; milestones <InfoTooltip content="Saved automatically · emojis welcome ✨" /></h2>
                </div>
                <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{milestonesDone}/{milestones.length} done</span>
              </div>

              <div className="field">
                <label>🧭 Monthly focus</label>
                <RichTextarea
                  singleLine
                  value={focusDraft}
                  onChange={updateFocus}
                  placeholder="What are you focusing on this month?"
                  ariaLabel="Monthly focus"
                />
              </div>

              <div className="section-label">Milestones</div>
              <div className="todo-add">
                <input
                  type="text"
                  value={newMilestone}
                  aria-label="New milestone"
                  onChange={(e) => setNewMilestone(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addMilestone();
                  }}
                  placeholder="Add a milestone… (emojis welcome 🏔️)"
                />
                <button
                  type="button"
                  className={`btn btn-small emoji-toggle ${emojiOpen ? 'open' : ''}`}
                  aria-label="Pick an emoji"
                  aria-expanded={emojiOpen}
                  title="Pick an emoji"
                  onClick={() => setEmojiOpen((v) => !v)}
                >
                  😊
                </button>
                <button
                  className="btn btn-primary btn-small"
                  onClick={addMilestone}
                  disabled={!newMilestone.trim() || createMilestone.isPending}
                >
                  + Add
                </button>
              </div>
              {emojiOpen && (
                <div className="emoji-picker" role="group" aria-label="Pick an emoji">
                  {EMOJI_CHOICES.map((emoji) => (
                    <button key={emoji} type="button" className="emoji-choice" onClick={() => pickEmoji(emoji)}>
                      {emoji}
                    </button>
                  ))}
                  <InfoTooltip content="Or type any emoji directly in the title." />
                </div>
              )}
              <div className="color-pick-row">
                <span className="muted" style={{ fontSize: 12 }}>Box colour</span>
                {MILESTONE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`color-swatch ${newColor === c.id ? 'active' : ''}`}
                    style={{ background: c.dot }}
                    title={c.label}
                    aria-label={`New milestone colour: ${c.label}`}
                    aria-pressed={newColor === c.id}
                    onClick={() => setNewColor(c.id)}
                  />
                ))}
              </div>

              {milestones.length === 0 ? (
                <div className="empty-note">🏔️ No milestones yet. Add what you want to achieve this month and give it a colour.</div>
              ) : (
                <div className="milestone-list">
                  {milestones.map((ms, index) => (
                    <MilestoneRow
                      key={ms.id}
                      milestone={ms}
                      index={index}
                      total={milestones.length}
                      onToggle={() => toggleMilestone(ms)}
                      onProgress={() => progressMilestone(ms)}
                      onRename={(title) => renameMilestone(ms, title)}
                      onColor={(color) => recolorMilestone(ms, color)}
                      onMove={(direction) => moveMilestone(ms.id, direction)}
                      onDelete={() => removeMilestone(ms)}
                    />
                  ))}
                </div>
              )}
              <div className="milestone-help">
                <InfoTooltip content="Use ▲ ▼ to move milestones up or down by priority · tap the colour dot on a box to recolour it." />
              </div>
            </section>
          )}

          {tab === 'reflect' && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title"><span className="emoji"><Icon name="pencil" size={15} strokeWidth={2.2} /></span> Reflect <InfoTooltip content="Monthly review — weekly wins & lessons appear here automatically." /></h2>
                </div>
              </div>
              <div className="field">
                <label>🏆 Highlights &amp; wins</label>
                <ReflectList
                  key={`${month}-wins`}
                  placeholder="Add a win from this month…"
                  items={myWins}
                  weekItems={weekWins}
                  onAdd={addWin}
                  onRemove={removeWin}
                  onKeep={keepWin}
                  emptyText="🏆 No wins yet — they’ll show up here from your weekly reviews, or add one now."
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>💡 Lessons</label>
                <ReflectList
                  key={`${month}-lessons`}
                  placeholder="Add a lesson from this month…"
                  items={myLessons}
                  weekItems={weekLessons}
                  onAdd={addLesson}
                  onRemove={removeLesson}
                  onKeep={keepLesson}
                  emptyText="💡 No lessons yet — weekly lessons flow in here, or add your own."
                />
              </div>
            </section>
          )}

          {tab === 'habits' && (
          <>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title"><span className="emoji"><Icon name="check-circle" size={15} strokeWidth={2.2} /></span> Habit tracker <InfoTooltip content="Tap a circle to tick a day off; type a number to log the real value — 8,000 of 10,000 stays 8,000. Tap any date above to open that day." /></h2>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', whiteSpace: 'nowrap' }}>
                <span className="muted" style={{ fontSize: 12 }}>{habits.length} habits · {daysInMonth} days</span>
                <button type="button" className="btn btn-primary" onClick={() => setHabitForm(null)}>+ Add habit</button>
              </div>
            </div>
            <div className="habit-scroll">
              <table className="habit-table">
                <thead>
                  <tr>
                    <th className="habit-corner">Habit</th>
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const dayNum = i + 1;
                      const dayKey = `${month}-${`${dayNum}`.padStart(2, '0')}`;
                      const dow = dowOf(dayNum);
                      const weekend = dow === 0 || dow === 6;
                      const isToday = dayKey === todayKey;
                      return (
                        <th key={i} className={`habit-th${weekend ? ' weekend' : ''}${isToday ? ' today' : ''}`}>
                          <Link to={`/day/${dayKey}`} className="habit-day-link" title={`Open ${DOW_NAME[dow]} ${dayKey}`}>
                            <span className="habit-dow">{DOW_LETTER[dow]}</span>
                            <span className="habit-daynum">{dayNum}</span>
                          </Link>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {habits.map((h) => {
                    const doneCount = logs.filter((l) => l.habitId === h.id && l.isDone).length;
                    const pct = Math.min(100, Math.round((doneCount / daysInMonth) * 100));
                    return (
                    <tr key={h.id} style={{ '--habit-color': h.color ?? 'var(--accent)' } as CSSProperties}>
                      <th scope="row" className="habit-label">
                        <div className="habit-name-row">
                          <span className="habit-dot" style={{ background: h.color ?? 'var(--accent)' }} />
                          <span className="habit-name" title={h.name}>{h.name}</span>
                          <button
                            type="button"
                            className="habit-edit"
                            aria-label={`Edit ${h.name}`}
                            onClick={() => setHabitForm(h)}
                          >
                            ✏️
                          </button>
                        </div>
                        <div className="habit-meta">
                          <span className="habit-target">
                            {h.type === 'NUMERIC' ? `target ${h.targetValue ?? '—'} ${h.unit ?? ''}`.trim() : 'daily check'}
                          </span>
                          <span className="habit-count" title={`${doneCount} of ${daysInMonth} days done this month`}>
                            {doneCount} ✓
                          </span>
                        </div>
                        <div className="habit-rowbar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                      </th>
                      {Array.from({ length: daysInMonth }, (_, i) => {
                        const dayNum = i + 1;
                        const day = `${month}-${`${dayNum}`.padStart(2, '0')}`;
                        const log = logMap[`${h.id}:${day}`];
                        const target = h.targetValue ?? 0;
                        const dow = dowOf(dayNum);
                        const weekend = dow === 0 || dow === 6;
                        const isToday = day === todayKey;
                        return (
                          <td key={day} className={`habit-td${weekend ? ' weekend' : ''}${isToday ? ' today' : ''}`}>
                            {h.type === 'CHECKBOX' ? (
                              <button
                                type="button"
                                className={`habit-dot-check ${log?.isDone ? 'done' : ''}`}
                                aria-label={`${h.name} on ${day}: ${log?.isDone ? 'done' : 'not done'}`}
                                aria-pressed={Boolean(log?.isDone)}
                                onClick={() => logMutation.mutate({ habitId: h.id, date: day, patch: { isDone: !log?.isDone } })}
                              >
                                {log?.isDone ? '✓' : ''}
                              </button>
                            ) : (
                              <MonthNumericCell
                                label={`${h.name} on ${day}`}
                                log={log}
                                target={target}
                                onToggle={() => logMutation.mutate({ habitId: h.id, date: day, patch: { isDone: !log?.isDone } })}
                                onValue={(value) =>
                                  logMutation.mutate({
                                    habitId: h.id,
                                    date: day,
                                    // Hitting the target ticks the habit; a lower number never unticks one you checked.
                                    patch: { valueNumeric: value, ...(value != null && value >= target ? { isDone: true } : {}) },
                                  })
                                }
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    );
                  })}
                  {habits.length === 0 && (
                    <tr>
                      <td colSpan={daysInMonth + 1} className="habit-empty">
                        🌱 No habits yet — press “+ Add habit” above to create your first one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title"><span className="emoji"><Icon name="chart-line" size={15} strokeWidth={2.2} /></span> Habit progress <InfoTooltip content="Pick the graph you like — progress bars, circles, a line graph or a daily heatmap." /></h2>
              </div>
              <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{stats ? `${Math.round((stats.overallCompletionRate || 0) * 100)}% overall` : '—'}</div>
            </div>

            <SectionTabs
              ariaLabel="Habit progress graph type"
              panelId="habit-graph-panel"
              active={graph}
              onChange={chooseGraph}
              tabs={HABIT_GRAPH_OPTIONS.map((option) => ({ id: option.id, icon: option.icon, label: option.label }))}
            />

            <div id="habit-graph-panel" role="tabpanel" aria-label={`Habit progress: ${HABIT_GRAPH_OPTIONS.find((o) => o.id === graph)?.label ?? ''} graph`}>
              {!stats || stats.habits.length === 0 ? (
                <div className="empty-note">📈 No habit data for this month yet. Tick a habit in the tracker above and your graphs will appear here.</div>
              ) : (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${month}-${graph}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {graph === 'bars' && <HabitBars stats={stats} />}
                    {graph === 'rings' && <HabitRings stats={stats} />}
                    {graph === 'line' && <HabitLine stats={stats} />}
                    {graph === 'heatmap' && <HabitHeatmap stats={stats} />}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          </section>
          </>
          )}

          {tab === 'library' && (
            <LibraryTab
              books={
                <Bookshelf />
              }
              photos={
                <section className="panel">
                  <div className="panel-header">
                    <div>
                      <h2 className="panel-title">
                        <span className="emoji"><Icon name="image" size={15} strokeWidth={2.2} /></span> Photo memories{' '}
                        <InfoTooltip content="Includes Photo of the day from each day page, plus uploads you add here. Same pool as Library → Photos." />
                      </h2>
                    </div>
                    <button className="btn" type="button" onClick={() => setUploadOpen(true)}>+ Upload</button>
                  </div>
                  <div className="grid-3">
                    {dayPhotos.map((p) => {
                      const day = p.entryDate.slice(0, 10);
                      const label = new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      });
                      return (
                        <Link
                          key={`day-${day}`}
                          to={`/day/${day}`}
                          style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--bg-softer)', color: 'inherit', textDecoration: 'none' }}
                        >
                          <img
                            src={p.photo}
                            alt={p.photoCaption || `Photo from ${label}`}
                            style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }}
                          />
                          <div style={{ padding: 10, fontSize: 12 }} className="muted">
                            {p.photoEmoji ? `${p.photoEmoji} ` : ''}
                            {p.photoCaption || label}
                            <span style={{ display: 'block', marginTop: 2, opacity: 0.75 }}>Photo of the day · {label}</span>
                          </div>
                        </Link>
                      );
                    })}
                    {assets.map((a) => (
                      <div key={a.id} style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--bg-softer)' }}>
                        <img src={assetUrl(a.fileName)} alt="" style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }} />
                        <div style={{ padding: 10, fontSize: 12 }} className="muted">
                          {a.captionMemory || 'No memory added'}
                          {a.capturedDate && (
                            <span style={{ display: 'block', marginTop: 2, opacity: 0.75 }}>
                              {a.capturedDate.slice(0, 10)}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                    {dayPhotos.length === 0 && assets.length === 0 && (
                      <div className="empty-note" style={{ gridColumn: '1 / -1' }}>
                        🖼️ No photos for this month yet — add Photo of the day on a Day page, or upload here.
                      </div>
                    )}
                  </div>
                </section>
              }
            />
          )}
        </div>

        <AnimatePresence>
          {uploadOpen && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setUploadOpen(false)}>
              <motion.div className="modal" {...modalMotion} onClick={(e) => e.stopPropagation()}>
                <h2 style={{ marginTop: 0 }}>📸 Upload a memory</h2>
                <div className="field"><label>Photo</label><input type="file" accept="image/*" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} /></div>
                <div className="field"><label>Date</label><input type="date" value={capturedDate} onChange={(e) => setCapturedDate(e.target.value)} /></div>
                <div className="field"><label>Memory behind this photo (optional)</label><RichTextarea value={memory} onChange={setMemory} placeholder="What were you feeling? What happened?" ariaLabel="Memory behind this photo" /></div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button className="btn" onClick={() => setUploadOpen(false)}>Cancel</button>
                  <button className="btn btn-primary" onClick={() => void upload()} disabled={!uploadFile || uploading}>
                    {uploading ? 'Saving…' : 'Save memory'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {habitForm !== undefined && <HabitFormModal habit={habitForm} onClose={() => setHabitForm(undefined)} />}
      </div>
    </>
  );
}
