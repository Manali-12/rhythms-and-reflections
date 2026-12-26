import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Icon } from '../../components/Icon';
import { BLOCK_EMOJI, type Part, type Task, type TimeBlock } from './types';

/* ---------------------------------------------------------------------- */
/* The sky that follows you: an original SVG/CSS scene that shifts morning  */
/* → afternoon → sunset → night, with the sun/moon travelling an arc.      */
/* ---------------------------------------------------------------------- */

/** Orb + ink only — surface wash is token-mixed in CSS so edges blend into the canvas. */
const SKY: Record<Part, { orb: string; ink: string; sub: string }> = {
  morning: {
    orb: 'linear-gradient(160deg, #ffe3a8, #ffb877)',
    ink: 'var(--ink)',
    sub: 'var(--ink-3)',
  },
  afternoon: {
    orb: 'linear-gradient(160deg, #ffe08a, #ffc457)',
    ink: 'var(--ink)',
    sub: 'var(--ink-3)',
  },
  evening: {
    orb: 'linear-gradient(160deg, #ffb48c, #ff8f76)',
    ink: 'var(--ink)',
    sub: 'var(--ink-3)',
  },
  night: {
    orb: 'linear-gradient(160deg, #fdf7e4, #d9d3f2)',
    ink: 'var(--ink)',
    sub: 'var(--ink-3)',
  },
};

const GREETINGS: Record<Part, { line: string; sub: string }> = {
  morning: { line: 'Good morning', sub: 'Let’s make today count.' },
  afternoon: { line: 'Good afternoon', sub: 'Keep the rhythm going.' },
  evening: { line: 'Good evening', sub: 'Wind down and reflect on the day.' },
  night: { line: 'Good night', sub: 'The day is done — rest well.' },
};

/** Point on the sun/moon arc for a given hour (5:00 → 23:00 across the arc). */
function orbPosition(hour: number): { x: number; y: number; t: number } {
  const t = Math.min(1, Math.max(0, (hour - 5) / 18));
  const p0 = { x: 40, y: 236 };
  const p1 = { x: 400, y: -30 };
  const p2 = { x: 760, y: 236 };
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    t,
  };
}

function SkyScene({ part, hour }: { part: Part; hour: number }) {
  const { x, y } = orbPosition(hour);
  const isNight = part === 'night';
  return (
    <div className="sky-scene" aria-hidden="true">
      <svg className="sky-arc" viewBox="0 0 800 300" preserveAspectRatio="none">
        <path
          d="M40 236 Q400 -30 760 236"
          fill="none"
          stroke={isNight ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.75)'}
          strokeWidth="2"
          strokeDasharray="2 10"
          strokeLinecap="round"
        />
      </svg>
      {isNight && (
        <svg className="sky-stars" viewBox="0 0 800 300" preserveAspectRatio="none">
          {[
            [90, 54], [180, 120], [300, 40], [430, 96], [540, 46],
            [640, 132], [712, 62], [240, 176], [500, 168], [60, 150],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 2.4 : 1.6} fill="#fff" opacity={i % 2 ? 0.55 : 0.85} />
          ))}
        </svg>
      )}
      <div className="sky-cloud sky-cloud-a" />
      <div className="sky-cloud sky-cloud-b" />
      <div
        className="sky-orb"
        style={{
          left: `${(x / 800) * 100}%`,
          top: `${(y / 300) * 100}%`,
          background: SKY[part].orb,
        }}
      >
        {isNight ? (
          <svg viewBox="0 0 64 64" className="sky-moon" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="#f7f3ff" />
            <circle cx="24" cy="26" r="6" fill="#e2ddf4" />
            <circle cx="40" cy="40" r="4.5" fill="#e6e1f6" />
            <circle cx="43" cy="22" r="3" fill="#e9e4f8" />
          </svg>
        ) : (
          <span className="sky-glow" />
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */

export interface SkyHeroProps {
  now: Date;
  part: Part;
  dateStr: string;
  timeStr: string;
  timezone: string;
  isBirthday: boolean;
  age: number | null;
  tasks: Task[];
  carryOver: Task[];
  blocks: TimeBlock[];
  onToggleTask: (task: Task) => void;
  /** Extra cards rendered in the hero's right column (e.g. the spark card). */
  children?: ReactNode;
}

export function SkyHero({
  now,
  part,
  dateStr,
  timeStr,
  timezone,
  isBirthday,
  age,
  tasks,
  carryOver,
  blocks,
  onToggleTask,
  children,
}: SkyHeroProps) {
  const greeting = GREETINGS[part];
  const reminderTasks = tasks.slice(0, 4);
  const reminderBlocks = blocks.slice(0, 3);
  const hasReminders = reminderTasks.length > 0 || reminderBlocks.length > 0 || carryOver.length > 0;
  const style = { ['--hero-ink' as string]: SKY[part].ink, ['--hero-sub' as string]: SKY[part].sub };
  const tuckSpark = part === 'evening' || part === 'night';

  return (
    <motion.section
      className={`sky-hero sky-hero-${part}${tuckSpark ? ' spark-tucked' : ''}`}
      style={style}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="sky-bg" aria-hidden="true" />
      <SkyScene part={part} hour={now.getHours() + now.getMinutes() / 60} />

      <div className="sky-content">
        <div className="sky-left">
          <div className="sky-topline">
            <span className="sky-date">{dateStr}</span>
            <span className="sky-timezone">{timezone}</span>
          </div>

          <div className="sky-clock" aria-live="off">
            {timeStr}
          </div>

          <h1 className="sky-title">
            {isBirthday ? `Happy birthday${age != null ? ` — ${age} today` : ''}!` : greeting.line}
          </h1>
          <p className="sky-sub">
            {isBirthday ? 'Wishing you a wonderful year ahead.' : greeting.sub}
          </p>

          <Link className="sky-cta" to={`/day/${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`}>
            <Icon name="sun" size={15} strokeWidth={2.2} />
            Open today’s page
            <Icon name="chevron-right" size={14} strokeWidth={2.4} />
          </Link>
        </div>

        <div className="sky-right">
          <div className="sky-reminders">
            <div className="sky-card-title">
              <Icon name="clock" size={14} strokeWidth={2.2} /> Today’s rhythm
            </div>
            {hasReminders ? (
              <div className="sky-reminder-list">
                {carryOver.length > 0 && (
                  <div className="sky-reminder carry">
                    <Icon name="refresh" size={14} strokeWidth={2.2} />
                    <span>
                      {carryOver.length} unfinished from earlier {carryOver.length === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                )}
                {reminderTasks.map((t) => (
                  <div className="sky-reminder" key={t.id}>
                    <button
                      type="button"
                      className={`todo-check ${t.status === 'DONE' ? 'done' : ''}`}
                      aria-label={`Mark ${t.title} as ${t.status === 'DONE' ? 'not done' : 'done'}`}
                      aria-pressed={t.status === 'DONE'}
                      onClick={() => onToggleTask(t)}
                    >
                      {t.status === 'DONE' ? <Icon name="check" size={12} strokeWidth={3} /> : null}
                    </button>
                    <span className={`sky-reminder-text ${t.status === 'DONE' ? 'done' : ''}`}>
                      {t.title}
                      {t.isPriority && <span className="sky-pin" aria-label="Priority">!</span>}
                    </span>
                  </div>
                ))}
                {reminderBlocks.map((b) => (
                  <div className="sky-reminder" key={b.id}>
                    <span aria-hidden="true">{BLOCK_EMOJI[b.category]}</span>
                    <span className="sky-reminder-text">
                      {b.startTime}
                      {b.endTime ? `–${b.endTime}` : ''} · {b.title}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sky-reminder empty">Nothing planned yet — enjoy the calm.</div>
            )}
          </div>

          {children}
        </div>
      </div>
    </motion.section>
  );
}
