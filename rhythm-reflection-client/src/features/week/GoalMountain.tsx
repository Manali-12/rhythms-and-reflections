import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from '../../components/Icon';

/* ---------------------------------------------------------------------- */
/* Goals as a mountain climb: the route fills as goals get DONE, a climber   */
/* stands at your current height and a flag waits on the summit.             */
/* Everything drawn here is derived from the real goals list — no fake       */
/* numbers; with zero goals the climber waits at the base.                   */
/* ---------------------------------------------------------------------- */

export type MountainGoal = { id: string; title: string; status: string };

const ROUTE = 'M28 158 C68 152, 86 126, 106 108 S138 78, 154 54';

/** Follows the TopBar Calm/Punch switch (data-mode on <html>). */
function useUiMode(): 'calm' | 'punchy' {
  const [mode, setMode] = useState<'calm' | 'punchy'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.mode === 'punchy' ? 'punchy' : 'calm',
  );
  useLayoutEffect(() => {
    const root = document.documentElement;
    const sync = () => setMode(root.dataset.mode === 'punchy' ? 'punchy' : 'calm');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    return () => obs.disconnect();
  }, []);
  return mode;
}

export function GoalMountain({ goals }: { goals: MountainGoal[] }) {
  const total = goals.length;
  const done = goals.filter((g) => g.status === 'DONE').length;
  const inProgress = goals.filter((g) => g.status === 'IN_PROGRESS').length;
  const progress = total === 0 ? 0 : Math.min(1, done / total);

  const routeRef = useRef<SVGPathElement>(null);
  const [climber, setClimber] = useState({ x: 28, y: 158 });
  const uiMode = useUiMode();
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const route = routeRef.current;
    if (!route || typeof route.getPointAtLength !== 'function') return;
    const length = route.getTotalLength();
    const point = route.getPointAtLength(length * progress);
    setClimber({ x: point.x, y: point.y });
  }, [progress]);

  /* Calm: gentle silk ease; Punch: slightly springier settle. */
  const climberTransition = reduced
    ? { duration: 0 }
    : uiMode === 'punchy'
      ? { type: 'spring' as const, stiffness: 240, damping: 15, mass: 0.8 }
      : { duration: 0.75, ease: [0.22, 1, 0.36, 1] as const };

  const allDone = total > 0 && done === total;

  return (
    <section className="bento-card goal-mountain" aria-label="Goal climb">
      <div className="bento-head">
        <h2 className="bento-title">
          <span className="icon-chip icon-chip-plans">
            <Icon name="mountain" size={15} strokeWidth={2.2} />
          </span>
          Climb
        </h2>
        <span className={`sticker-badge sticker-plans ${allDone ? 'reached' : ''}`}>
          {total === 0 ? 'No goals yet' : allDone ? 'Summit reached' : `${done} of ${total} done`}
        </span>
      </div>

      <div className="goal-mountain-scene">
        <svg viewBox="0 0 260 170" className="goal-mountain-svg" role="img"
          aria-label={total === 0 ? 'A mountain waiting for goals' : `${done} of ${total} goals done`}>
          {/* far ridge */}
          <path d="M0 160 L58 96 L104 138 L150 88 L214 160 Z" fill="var(--chip-bg)" opacity="0.75" />
          {/* the mountain */}
          <path d="M8 162 L84 54 L126 106 L164 40 L252 162 Z" fill="color-mix(in srgb, var(--acc-plans) 20%, transparent)" />
          <path d="M164 40 L188 74 L176 78 L164 66 L152 80 L140 74 Z" fill="color-mix(in srgb, var(--acc-plans) 52%, #fff)" opacity="0.9" />
          <path d="M84 54 L104 82 L94 86 L84 76 L74 88 L64 82 Z" fill="color-mix(in srgb, var(--acc-plans) 42%, #fff)" opacity="0.8" />
          {/* base line */}
          <path d="M4 162 H256" stroke="color-mix(in srgb, var(--acc-plans) 45%, transparent)" strokeWidth="3" strokeLinecap="round" />

          {/* the route — dashed until you climb it */}
          <path d={ROUTE} fill="none" stroke="var(--line-2)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
          <path
            ref={routeRef}
            d={ROUTE}
            fill="none"
            stroke="var(--acc-plans)"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - progress}
            style={{ transition: 'stroke-dashoffset var(--dur-fill) var(--ease-fill)' }}
          />

          {/* summit flag */}
          <g className={`goal-flag ${allDone ? 'planted' : ''}`}>
            <path d="M164 40 V16" stroke="var(--ink-3)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M164 17 L188 23 L164 30 Z" fill={allDone ? 'var(--acc-plans)' : 'var(--line-2)'} className="goal-flag-cloth" />
          </g>

          {/* the climber */}
          <motion.g
            className="goal-climber"
            animate={{ x: climber.x, y: climber.y }}
            initial={false}
            transition={climberTransition}
          >
            <circle cx="0" cy="-16" r="4.6" fill="var(--acc-plans)" />
            <path d="M0 -11 V-3" stroke="var(--acc-plans)" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M0 -8 L-5 -4 M0 -8 L5 -5" stroke="var(--acc-plans)" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M0 -3 L-4 2 M0 -3 L4 2" stroke="var(--acc-plans)" strokeWidth="2.6" strokeLinecap="round" />
          </motion.g>
        </svg>
      </div>

      <div className="goal-mountain-stats">
        <span className="goal-stat">
          <Icon name="check" size={13} strokeWidth={2.6} /> {done} done
        </span>
        <span className="goal-stat">
          <Icon name="play" size={13} strokeWidth={2.6} /> {inProgress} in progress
        </span>
        <span className="goal-stat">
          <Icon name="flag" size={13} strokeWidth={2.4} /> {Math.max(0, total - done - inProgress)} to go
        </span>
      </div>
      {total === 0 && <p className="day-clock-empty">Add a goal to start climbing.</p>}
    </section>
  );
}
