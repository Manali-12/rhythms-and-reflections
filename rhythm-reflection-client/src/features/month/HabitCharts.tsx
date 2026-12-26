import { InfoTooltip } from '../../components/InfoTooltip';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/Icon';

export type HabitChartKind = 'bars' | 'rings' | 'line' | 'heatmap';

export type HabitStat = {
  habitId: string;
  name: string;
  type: 'CHECKBOX' | 'NUMERIC';
  targetValue: number | null;
  unit: string | null;
  doneDays: number;
  completionRate: number;
  totalValue: number;
};

export type HabitStatsData = {
  month: string;
  daysInMonth: number;
  habits: HabitStat[];
  overallCompletionRate: number;
  logs: { habitId: string; logDate: string; valueNumeric: number | null; isDone: boolean }[];
};

export const HABIT_GRAPH_OPTIONS: { id: HabitChartKind; label: string; icon: ReactNode }[] = [
  { id: 'bars', label: 'Progress', icon: <Icon name="chart-bar" size={14} strokeWidth={2.2} /> },
  { id: 'rings', label: 'Circles', icon: <Icon name="target" size={14} strokeWidth={2.2} /> },
  { id: 'line', label: 'Line', icon: <Icon name="chart-line" size={14} strokeWidth={2.2} /> },
  { id: 'heatmap', label: 'Heatmap', icon: <Icon name="calendar" size={14} strokeWidth={2.2} /> },
];

export const HABIT_GRAPH_STORAGE_KEY = 'rr-habit-graph';

export function readSavedHabitGraph(): HabitChartKind {
  try {
    const saved = window.localStorage.getItem(HABIT_GRAPH_STORAGE_KEY);
    if (saved === 'bars' || saved === 'rings' || saved === 'line' || saved === 'heatmap') return saved;
  } catch {
    /* ignore */
  }
  return 'bars';
}

/* One distinct colour per habit, reused across the circle + line views. */
const CHART_COLORS = ['#5f8a68', '#4f86bd', '#8468c2', '#c25f78', '#d0814d', '#bfa02f', '#359883', '#8a7f72'];
const habitColor = (index: number) => CHART_COLORS[index % CHART_COLORS.length];

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/** Map habitId → set of day-of-month numbers where the habit was checked off. */
function checkedDaysByHabit(stats: HabitStatsData): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>();
  for (const log of stats.logs ?? []) {
    if (!log.isDone) continue;
    const day = Number(log.logDate.slice(8, 10));
    if (!Number.isFinite(day)) continue;
    const set = map.get(log.habitId) ?? new Set<number>();
    set.add(day);
    map.set(log.habitId, set);
  }
  return map;
}

/* ---------------------------------------------------------------- bars */

export function HabitBars({ stats }: { stats: HabitStatsData }) {
  return (
    <div className="grid-3">
      {stats.habits.map((h) => (
        <div key={h.habitId} className="habit-card">
          <div style={{ fontWeight: 600, marginBottom: 8 }}>{h.name}</div>
          <div className="muted" style={{ fontSize: 12 }}>{h.doneDays}/{stats.daysInMonth} days · {Math.round(h.completionRate * 100)}%</div>
          <div className="habit-progress-track" style={{ marginTop: 8 }}>
            <div className="habit-progress-fill" style={{ width: `${Math.min(100, h.completionRate * 100)}%` }} />
          </div>
          {h.type === 'NUMERIC' && <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>Total: {h.totalValue} {h.unit || ''}</div>}
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- rings */

function Ring({
  ratio,
  color,
  size = 86,
  stroke = 8,
  label,
  children,
}: {
  ratio: number;
  color: string;
  size?: number;
  stroke?: number;
  label: string;
  children: ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <div className="ring-wrap" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#ece7de" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped) }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

export function HabitRings({ stats }: { stats: HabitStatsData }) {
  const totalDone = stats.habits.reduce((sum, h) => sum + h.doneDays, 0);
  const totalPossible = stats.habits.length * stats.daysInMonth;
  const overallPct = Math.round((stats.overallCompletionRate || 0) * 100);

  return (
    <>
      <div className="ring-summary">
        <Ring ratio={stats.overallCompletionRate || 0} color="#5f8a68" size={108} stroke={11} label={`Overall: ${overallPct}% of habit-days done`}>
          <span className="ring-value">{overallPct}%</span>
          <span className="ring-caption">overall</span>
        </Ring>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>🌿 {totalDone} of {totalPossible} habit-days checked</div>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
            {stats.habits.length} habits × {stats.daysInMonth} days this month
          </div>
        </div>
      </div>

      <div className="grid-3">
        {stats.habits.map((h, index) => {
          const pct = Math.round(h.completionRate * 100);
          return (
            <div key={h.habitId} className="habit-card ring-card">
              <Ring ratio={h.completionRate} color={habitColor(index)} label={`${h.name}: ${pct}% of days done`}>
                <span className="ring-value">{pct}%</span>
              </Ring>
              <div className="ring-meta">
                <div style={{ fontWeight: 600 }}>{h.name}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{h.doneDays}/{stats.daysInMonth} days done</div>
                {h.type === 'NUMERIC' && (
                  <div className="muted" style={{ fontSize: 11.5, marginTop: 3 }}>Total: {h.totalValue} {h.unit || ''}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="chart-note"><InfoTooltip content="Each ring shows the share of days this month the habit was checked off." /></div>
    </>
  );
}

/* ---------------------------------------------------------------- line */

export function HabitLine({ stats }: { stats: HabitStatsData }) {
  const { daysInMonth: n, habits } = stats;
  const doneSets = checkedDaysByHabit(stats);
  const totalDone = habits.reduce((sum, h) => sum + h.doneDays, 0);

  if (totalDone === 0) {
    return <div className="empty-note">📈 No habit check-ins yet this month — tick a habit in the tracker above and its line will start climbing here.</div>;
  }

  const W = 640;
  const H = 260;
  const padL = 34;
  const padR = 18;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const x = (day: number) => padL + ((day - 1) / Math.max(1, n - 1)) * plotW;
  const y = (value: number) => padT + plotH - (value / n) * plotH;

  const yTicks = Array.from(new Set([0, Math.round(n * 0.25), Math.round(n * 0.5), Math.round(n * 0.75), n])).sort((a, b) => a - b);
  const xTicks = Array.from(new Set([1, Math.round(n * 0.25), Math.round(n * 0.5), Math.round(n * 0.75), n])).sort((a, b) => a - b);

  const series = habits.map((habit, index) => {
    const done = doneSets.get(habit.habitId) ?? new Set<number>();
    let cumulative = 0;
    const points = Array.from({ length: n }, (_, i) => {
      const day = i + 1;
      const ticked = done.has(day);
      if (ticked) cumulative += 1;
      return { day, value: cumulative, ticked };
    });
    return {
      habit,
      color: habitColor(index),
      points,
      path: points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`).join(' '),
    };
  });

  return (
    <>
      <svg
        className="line-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Line graph of cumulative habit check-offs through ${stats.month}`}
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#ece7de"
              strokeWidth={1}
              strokeDasharray={tick === 0 ? undefined : '3 5'}
            />
            <text x={padL - 8} y={y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill="#9a9184">
              {tick}
            </text>
          </g>
        ))}
        {xTicks.map((day) => (
          <text key={day} x={x(day)} y={H - 9} textAnchor="middle" fontSize={10.5} fill="#9a9184">
            {day}
          </text>
        ))}
        {series.map((s) => (
          <g key={s.habit.habitId}>
            <path d={s.path} fill="none" stroke={s.color} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
            {s.points
              .filter((p) => p.ticked)
              .map((p) => (
                <circle key={p.day} cx={x(p.day)} cy={y(p.value)} r={3.4} fill="#fff" stroke={s.color} strokeWidth={2}>
                  <title>{`${s.habit.name} · day ${p.day}: ${p.value} day${p.value === 1 ? '' : 's'} done so far`}</title>
                </circle>
              ))}
          </g>
        ))}
      </svg>

      <div className="chart-legend">
        {series.map((s) => (
          <div key={s.habit.habitId} className="chart-legend-item">
            <span className="legend-line" style={{ background: s.color }} />
            <span>{s.habit.name}</span>
            <span className="muted" style={{ fontWeight: 500 }}>· {s.habit.doneDays}/{n} days</span>
          </div>
        ))}
      </div>
      <div className="chart-note"><InfoTooltip content="📈 Each line is the running total of days checked off this month — every dot is a day you ticked the habit. Numbers along the bottom are days of the month." /></div>
    </>
  );
}

/* ------------------------------------------------------------- heatmap */

const HEAT_LOW = [207, 229, 213];
const HEAT_HIGH = [79, 124, 89];

function heatColor(ratio: number): string {
  if (ratio <= 0) return '#f5f1e9';
  const t = Math.max(0, Math.min(1, ratio));
  return `rgb(${HEAT_LOW.map((v, i) => Math.round(v + (HEAT_HIGH[i] - v) * t)).join(', ')})`;
}

export function HabitHeatmap({ stats }: { stats: HabitStatsData }) {
  const { habits, daysInMonth: n } = stats;
  const [year, monthNumber] = stats.month.split('-').map(Number);
  // Monday-first calendar, matching the Week page.
  const firstWeekday = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
  const doneSets = checkedDaysByHabit(stats);

  const cells = Array.from({ length: n }, (_, i) => {
    const day = i + 1;
    const doneHabits = habits.filter((h) => doneSets.get(h.habitId)?.has(day));
    const ratio = habits.length ? doneHabits.length / habits.length : 0;
    return { day, done: doneHabits.length, ratio, names: doneHabits.map((h) => h.name) };
  });
  const checkIns = cells.reduce((sum, c) => sum + c.done, 0);
  const best = cells.reduce<(typeof cells)[number] | null>((top, c) => (!top || c.done > top.done ? c : top), null);

  return (
    <>
      <div className="heatmap" role="img" aria-label={`Daily habit completion heatmap for ${stats.month}`}>
        {WEEKDAYS.map((w, i) => (
          <div key={`dow-${i}`} className="heatmap-dow" aria-hidden="true">{w}</div>
        ))}
        {Array.from({ length: firstWeekday }, (_, i) => (
          <div key={`pad-${i}`} className="heatmap-pad" aria-hidden="true" />
        ))}
        {cells.map((c) => {
          const dateLabel = MONTH_DAY.format(new Date(year, monthNumber - 1, c.day));
          return (
            <div
              key={c.day}
              className="heatmap-cell"
              style={{
                background: heatColor(c.ratio),
                color: c.ratio <= 0 ? '#bdb4a5' : c.ratio >= 0.75 ? '#ffffff' : '#54634f',
              }}
              title={`${dateLabel} · ${c.done}/${habits.length} habits done${c.done ? `: ${c.names.join(', ')}` : ''}`}
            >
              <span aria-hidden="true">{c.day}</span>
            </div>
          );
        })}
      </div>

      <div className="heatmap-legend">
        <span>Less</span>
        {[0, 0.25, 0.5, 0.75, 1].map((r) => (
          <span key={r} className="heatmap-swatch" style={{ background: heatColor(r) }} />
        ))}
        <span>More</span>
        <span style={{ marginLeft: 10 }}>
          🔥 {checkIns} check-in{checkIns === 1 ? '' : 's'} this month
          {best && best.done > 0 ? ` · best day: ${MONTH_DAY.format(new Date(year, monthNumber - 1, best.day))} (${best.done}/${habits.length})` : ''}
        </span>
      </div>
      <div className="chart-note"><InfoTooltip content="🗓️ Each square is a day of the month — the greener it is, the more habits you checked off that day. Hover a square to see which ones." /></div>
    </>
  );
}
