import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type TabDef<T extends string> = { id: T; icon: ReactNode; label: string };
/**
 * Top navigation used by the Day, Week, Month, Year, Lifetime and Insights
 * pages. The active tab wears a shared-element pill (motion layoutId) that
 * slides between tabs; content swaps are handled by the caller with a short
 * fade + lift. Reuses the chart-tabs styles from the habit graphs.
 */
export function SectionTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
  panelId,
}: {
  tabs: readonly TabDef<T>[];
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  /** optional id of the tabpanel these tabs control (aria-controls) */
  panelId?: string;
}) {
  const reduced = useReducedMotion();
  /* unique per tablist so two lists on one page never fight over the pill */
  const pillId = `tab-pill-${ariaLabel.replace(/\s+/g, '-')}`;
  return (
    <div className="chart-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={panelId}
            className={`chart-tab ${isActive ? 'active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {isActive && (
              <motion.span
                layoutId={pillId}
                className="chart-tab-pill"
                transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 42 }}
              />
            )}
            <span className="tab-icon" aria-hidden="true">
              {tab.icon}
            </span>{' '}
            <span className="tab-label">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
