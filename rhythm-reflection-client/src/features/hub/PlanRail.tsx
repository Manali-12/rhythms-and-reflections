import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import type { Task } from './types';

type Props = {
  date: string;
  tasks: Task[];
  onToggle: (task: Task) => void;
  /** Compact floating rail on Hub; fuller panel on Day. */
  variant?: 'hub' | 'day';
};

/**
 * Right-side “Today’s Plan” rail — tick to complete with strikethrough,
 * synced via the same task PATCH as Day / Week.
 */
export function PlanRail({ date, tasks, onToggle, variant = 'hub' }: Props) {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem('rr-plan-rail') !== 'collapsed';
    } catch {
      return true;
    }
  });

  const toggleOpen = () => {
    setOpen((v) => {
      const next = !v;
      try {
        localStorage.setItem('rr-plan-rail', next ? 'open' : 'collapsed');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const done = tasks.filter((t) => t.status === 'DONE').length;
  const sorted = [...tasks].sort((a, b) => {
    if (a.status === 'DONE' !== (b.status === 'DONE')) return a.status === 'DONE' ? 1 : -1;
    if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });

  return (
    <aside className={`plan-rail plan-rail-${variant} ${open ? 'open' : 'collapsed'}`} aria-label="Today’s plan">
      <div className="plan-rail-head">
        <button type="button" className="plan-rail-toggle" aria-expanded={open} onClick={toggleOpen}>
          <Icon name={open ? 'chevron-right' : 'chevron-left'} size={14} strokeWidth={2.2} />
          <span className="plan-rail-title">
            Today’s plan
            <InfoTooltip content="Tick an item to complete it — strikethrough syncs with Day and Week." />
          </span>
        </button>
        {open && (
          <span className="plan-rail-count tabular-nums">
            {done}/{tasks.length}
          </span>
        )}
      </div>

      {open && (
        <div className="plan-rail-body">
          {sorted.length === 0 ? (
            <div className="plan-rail-empty">Nothing planned yet.</div>
          ) : (
            <ul className="plan-rail-list">
              {sorted.map((t) => {
                const isDone = t.status === 'DONE';
                return (
                  <li key={t.id} className={`plan-rail-item ${isDone ? 'done' : ''} ${t.isPriority ? 'priority' : ''}`}>
                    <button
                      type="button"
                      className={`todo-check ${isDone ? 'done' : ''}`}
                      aria-pressed={isDone}
                      aria-label={isDone ? `Mark ${t.title} as not done` : `Mark ${t.title} as done`}
                      onClick={() => onToggle(t)}
                    >
                      {isDone ? <Icon name="check" size={12} strokeWidth={3} /> : null}
                    </button>
                    <span className="plan-rail-text">{t.title}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link className="plan-rail-link" to={`/day/${date}`}>
            Open day →
          </Link>
        </div>
      )}
    </aside>
  );
}
