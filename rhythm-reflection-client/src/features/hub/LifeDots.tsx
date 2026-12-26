import { useMemo, useState } from 'react';
import { InfoTooltip } from '../../components/InfoTooltip';
import { useSettings } from '../../api/settings';
import { toISODate } from '../../api/dates';

type ViewMode = 'year' | 'spiral';

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  const diff = d.getTime() - start.getTime();
  return Math.floor(diff / 86_400_000);
}

function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function dateFromDayOfYear(year: number, doy: number): Date {
  const d = new Date(year, 0, 1);
  d.setDate(doy);
  return d;
}

/** Archimedean spiral points fully inside a 100×100 box (margin for marker size). */
function spiralPoint(i: number, total: number): { x: number; y: number } {
  const t = total <= 1 ? 0 : i / (total - 1);
  const turns = 4.5;
  const angle = t * Math.PI * 2 * turns - Math.PI / 2;
  const maxR = 44; /* stay inside 50±44 → 6…94 */
  const radius = 3 + t * maxR;
  return {
    x: 50 + Math.cos(angle) * radius,
    y: 50 + Math.sin(angle) * radius,
  };
}

/**
 * Right-rail “Life Goes On” year markers — Year grid or contained Spiral.
 */
export function LifeDots({ now = new Date() }: { now?: Date }) {
  const { data: settings } = useSettings();
  const [view, setView] = useState<ViewMode>(() => {
    try {
      return localStorage.getItem('rr-life-dots') === 'spiral' ? 'spiral' : 'year';
    } catch {
      return 'year';
    }
  });
  const [focus, setFocus] = useState<number | null>(null);

  const year = now.getFullYear();
  const total = daysInYear(year);
  const todayDoy = Math.min(dayOfYear(now), total);

  const activeDates = useMemo(() => {
    const set = new Set<string>();
    for (const p of settings?.blockWall?.placements ?? []) {
      if (p.date.startsWith(`${year}-`)) set.add(p.date);
    }
    return set;
  }, [settings?.blockWall?.placements, year]);

  const spiralPts = useMemo(
    () => Array.from({ length: total }, (_, i) => spiralPoint(i, total)),
    [total],
  );

  const pickView = (next: ViewMode) => {
    setView(next);
    try {
      localStorage.setItem('rr-life-dots', next);
    } catch {
      /* ignore */
    }
  };

  const focusDate = focus != null ? dateFromDayOfYear(year, focus) : null;
  const focusIso = focusDate ? toISODate(focusDate) : null;
  const focusLabel = focusDate
    ? focusDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    : null;

  return (
    <section className="life-dots" aria-label="Life dots">
      <div className="life-dots-head">
        <h2 className="life-dots-title">
          Life dots
          <InfoTooltip content="One square per day of the year. Filled days are already behind you — hover for the date and whether you logged Block Wall activity." />
        </h2>
        <div className="life-dots-toggle" role="group" aria-label="Life dots view">
          <button type="button" className={view === 'year' ? 'on' : ''} aria-pressed={view === 'year'} onClick={() => pickView('year')}>
            365
          </button>
          <button type="button" className={view === 'spiral' ? 'on' : ''} aria-pressed={view === 'spiral'} onClick={() => pickView('spiral')}>
            Spiral
          </button>
        </div>
      </div>

      <div className="life-dots-count tabular-nums" aria-live="polite">
        <strong>{todayDoy}</strong>
        <span className="muted">/{total}</span>
      </div>

      <div className="life-dots-stage">
        {view === 'year' ? (
          <div className="life-dots-grid" role="img" aria-label={`${todayDoy} of ${total} days elapsed`}>
            {Array.from({ length: total }, (_, i) => {
              const doy = i + 1;
              const filled = doy <= todayDoy;
              const iso = toISODate(dateFromDayOfYear(year, doy));
              const has = activeDates.has(iso);
              const isToday = doy === todayDoy;
              return (
                <button
                  key={doy}
                  type="button"
                  className={`life-dot ${filled ? 'filled' : ''} ${has ? 'has' : ''} ${isToday ? 'today' : ''}`}
                  aria-label={`${iso}${has ? ', has activity' : ''}${isToday ? ', today' : ''}`}
                  onMouseEnter={() => setFocus(doy)}
                  onFocus={() => setFocus(doy)}
                  onMouseLeave={() => setFocus(null)}
                  onBlur={() => setFocus(null)}
                />
              );
            })}
          </div>
        ) : (
          <svg
            className="life-dots-spiral-svg"
            viewBox="0 0 100 100"
            role="img"
            aria-label={`Spiral · ${todayDoy} of ${total}`}
          >
            {spiralPts.map((pt, i) => {
              const doy = i + 1;
              const filled = doy <= todayDoy;
              const iso = toISODate(dateFromDayOfYear(year, doy));
              const has = activeDates.has(iso);
              const isToday = doy === todayDoy;
              const size = isToday ? 1.6 : 1.15;
              return (
                <rect
                  key={doy}
                  x={pt.x - size / 2}
                  y={pt.y - size / 2}
                  width={size}
                  height={size}
                  rx={0.2}
                  className={`life-dot-svg ${filled ? 'filled' : ''} ${has ? 'has' : ''} ${isToday ? 'today' : ''}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${iso}${has ? ', has activity' : ''}${isToday ? ', today' : ''}`}
                  onMouseEnter={() => setFocus(doy)}
                  onFocus={() => setFocus(doy)}
                  onMouseLeave={() => setFocus(null)}
                  onBlur={() => setFocus(null)}
                />
              );
            })}
          </svg>
        )}
      </div>

      <div className="life-dots-tip" aria-live="polite">
        {focusLabel && focusIso ? (
          <>
            <span>{focusLabel}</span>
            <span className="muted">{activeDates.has(focusIso) ? ' · activity logged' : ' · open day'}</span>
          </>
        ) : (
          <span className="muted">Hover a square for its date</span>
        )}
      </div>
    </section>
  );
}
