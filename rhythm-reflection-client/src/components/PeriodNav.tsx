import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { btnClass } from './ui';

type NavTarget =
  | { to: string; onClick?: never; disabled?: boolean }
  | { to?: never; onClick: () => void; disabled?: boolean };

export type PeriodNavProps = {
  /** Previous period — icon + optional desktop label. */
  prev: NavTarget & { label?: string; ariaLabel: string };
  /** Next period. */
  next: NavTarget & { label?: string; ariaLabel: string };
  /** Optional “jump to current” control (hidden when already current). */
  current?: (NavTarget & { label: string }) | null;
  /** Optional center slot (e.g. Gallery month label). */
  center?: ReactNode;
  className?: string;
};

function PeriodControl({
  target,
  ariaLabel,
  label,
  side,
}: {
  target: NavTarget;
  ariaLabel: string;
  label?: string;
  side: 'prev' | 'next';
}) {
  const className = `${btnClass('secondary', 'md')} period-nav-btn period-nav-${side}`;
  const body =
    side === 'prev' ? (
      <>
        <Icon name="chevron-left" size={14} strokeWidth={2.2} />
        {label ? <span className="period-nav-label">{label}</span> : null}
      </>
    ) : (
      <>
        {label ? <span className="period-nav-label">{label}</span> : null}
        <Icon name="chevron-right" size={14} strokeWidth={2.2} />
      </>
    );

  if (target.to) {
    return (
      <Link to={target.to} className={className} aria-label={ariaLabel} title={ariaLabel} aria-disabled={target.disabled || undefined}>
        {body}
      </Link>
    );
  }

  return (
    <button type="button" className={className} aria-label={ariaLabel} title={ariaLabel} disabled={target.disabled} onClick={target.onClick}>
      {body}
    </button>
  );
}

/**
 * Shared Prev / Current / Next horizon controls — fixed 36px height,
 * nowrap labels, consistent across Day · Week · Month · Year · Gallery.
 */
export function PeriodNav({ prev, next, current, center, className = '' }: PeriodNavProps) {
  return (
    <nav className={`period-nav ${className}`.trim()} aria-label="Period">
      <PeriodControl
        side="prev"
        target={prev}
        ariaLabel={prev.ariaLabel}
        label={prev.label ?? 'Previous'}
      />
      {center ? <div className="period-nav-center">{center}</div> : null}
      {current && (
        current.to ? (
          <Link to={current.to} className={`${btnClass('ghost', 'md')} period-nav-current horizon-jump`}>
            {current.label}
          </Link>
        ) : (
          <button type="button" className={`${btnClass('ghost', 'md')} period-nav-current horizon-jump`} onClick={current.onClick} disabled={current.disabled}>
            {current.label}
          </button>
        )
      )}
      <PeriodControl
        side="next"
        target={next}
        ariaLabel={next.ariaLabel}
        label={next.label ?? 'Next'}
      />
    </nav>
  );
}
