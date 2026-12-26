import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { hhmmToMinutes, type TimeBlock } from './types';

/* ---------------------------------------------------------------------- */
/* Central day clock: the whole day as one ring, split into the real time   */
/* blocks, with the current block, time left and what's next in the middle. */
/* ---------------------------------------------------------------------- */

const SIZE = 220;
const R = 86;
const CX = SIZE / 2;
const CY = SIZE / 2;

const polar = (deg: number, radius = R) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
};

/** Stroke arc between two angles (degrees, 0 = top, clockwise). */
function arcPath(a0: number, a1: number, radius = R) {
  const p0 = polar(a0, radius);
  const p1 = polar(a1, radius);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A${radius} ${radius} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

const toAngle = (minutes: number) => (minutes / 1440) * 360;

type Segment = { id: string; a0: number; a1: number; category: TimeBlock['category']; title: string };

function formatLeft(minutes: number): string {
  if (minutes <= 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function DayClock({ blocks, now, date }: { blocks: TimeBlock[]; now: Date; date: string }) {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const segments: Segment[] = blocks
    .map((b) => {
      const start = hhmmToMinutes(b.startTime);
      const end = b.endTime ? hhmmToMinutes(b.endTime) : Math.min(1440, start + 60);
      return { id: b.id, start, end, category: b.category, title: b.title };
    })
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start)
    .map((b) => ({
      id: b.id,
      a0: toAngle(b.start) + 1.4,
      a1: toAngle(b.end) - 1.4,
      category: b.category,
      title: b.title,
    }));

  const planned = blocks
    .map((b) => ({ ...b, start: hhmmToMinutes(b.startTime), end: b.endTime ? hhmmToMinutes(b.endTime) : Math.min(1440, hhmmToMinutes(b.startTime) + 60) }))
    .sort((a, b) => a.start - b.start);

  const current = planned.find((b) => nowMinutes >= b.start && nowMinutes < b.end);
  const next = planned.find((b) => b.start > nowMinutes);
  const nowAngle = toAngle(nowMinutes);

  return (
    <section className="bento-card day-clock-card">
      <div className="bento-head">
        <h2 className="bento-title">
          <span className="icon-chip icon-chip-today">
            <Icon name="clock" size={15} strokeWidth={2.2} />
          </span>
          Day clock
        </h2>
        <Link className="bento-link" to={`/day/${date}`}>
          Day page <Icon name="chevron-right" size={13} strokeWidth={2.4} />
        </Link>
      </div>

      <div className="day-clock-wrap">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="day-clock-svg" role="img" aria-label="Today's time blocks">
          {/* faint 24h track */}
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--track)" strokeWidth="16" opacity="0.5" />
          {/* real blocks */}
          {segments.map((s) => (
            <motion.path
              key={s.id}
              d={arcPath(s.a0, Math.max(s.a0 + 1.2, s.a1))}
              fill="none"
              className={`day-seg seg-${s.category.toLowerCase()}`}
              strokeWidth="16"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <title>{s.title}</title>
            </motion.path>
          ))}
          {/* now hand */}
          <g className="day-now" transform={`rotate(${nowAngle} ${CX} ${CY})`}>
            <line x1={CX} y1={CY - 58} x2={CX} y2={CY - 118} stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx={CX} cy={CY - 118} r="5" fill="var(--ink)" />
          </g>
          <circle cx={CX} cy={CY} r={R - 26} fill="var(--bg-softer)" />
        </svg>

        <div className="day-clock-center">
          {current ? (
            <>
              <span className="day-clock-label">Now</span>
              <span className="day-clock-block">{current.title}</span>
              <span className="day-clock-left">{formatLeft(current.end - nowMinutes)} left</span>
            </>
          ) : (
            <>
              <span className="day-clock-label">Now</span>
              <span className="day-clock-block">Unscheduled</span>
              <span className="day-clock-left">
                {next ? `Next ${next.startTime}` : 'Open time'}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="day-clock-next">
        <span className="day-clock-next-label">Up next</span>
        {next ? (
          <span className="day-clock-next-value">
            {next.startTime} · {next.title}
          </span>
        ) : (
          <span className="day-clock-next-value muted">Nothing else planned</span>
        )}
      </div>

      {blocks.length === 0 && (
        <div className="day-clock-empty"><InfoTooltip content="No time blocks yet — add one on the day page and the clock will follow your day." /></div>
      )}
    </section>
  );
}
