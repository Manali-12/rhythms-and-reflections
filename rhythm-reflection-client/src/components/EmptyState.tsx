import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * Empty states that are designed, not apologetic. Each scene is an original
 * small SVG drawn for this app (no stock art, no dependency) and tinted with
 * CSS variables so it follows the mood theme + light/dark mode automatically.
 */

export type SceneName = 'sky' | 'mountain' | 'garden' | 'bookshelf' | 'bottle' | 'jar';

function Sky() {
  return (
    <svg viewBox="0 0 160 96" className="scene" aria-hidden="true">
      <defs>
        <linearGradient id="sky-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="color-mix(in srgb, var(--acc-today) 34%, transparent)" />
          <stop offset="100%" stopColor="color-mix(in srgb, var(--acc-today-2) 24%, transparent)" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="144" height="80" rx="18" fill="url(#sky-g)" />
      <circle cx="52" cy="40" r="13" fill="color-mix(in srgb, var(--acc-today-2) 70%, #fff)" />
      <path d="M18 68h124" stroke="color-mix(in srgb, var(--acc-today) 55%, transparent)" strokeWidth="3" strokeLinecap="round" />
      <path d="M96 34c6-6 16-3 16 5 8 0 12 6 9 12H88c-4-6 0-14 8-17z" fill="#fff" opacity=".75" />
      <path d="M30 78c10-8 24-8 34 0" stroke="var(--acc-today)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Mountain() {
  return (
    <svg viewBox="0 0 160 96" className="scene" aria-hidden="true">
      <path d="M6 84 54 24l26 32 18-20 50 48z" fill="color-mix(in srgb, var(--acc-plans) 26%, transparent)" />
      <path d="M54 24 78 56 66 62 44 44z" fill="color-mix(in srgb, var(--acc-plans) 55%, #fff)" opacity=".8" />
      <path d="M110 68V44l14 5-14 5" fill="var(--acc-plans)" />
      <path d="M110 44v40" stroke="var(--acc-plans)" strokeWidth="3" strokeLinecap="round" />
      <path d="M6 84h148" stroke="color-mix(in srgb, var(--acc-plans) 45%, transparent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Garden() {
  return (
    <svg viewBox="0 0 160 96" className="scene" aria-hidden="true">
      <path d="M20 80c0-14 10-24 22-24s22 10 22 24z" fill="color-mix(in srgb, var(--acc-health) 30%, transparent)" />
      <path d="M42 80V52" stroke="var(--acc-health)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="42" cy="46" r="9" fill="color-mix(in srgb, var(--acc-health) 65%, #fff)" />
      <path d="M84 80V60" stroke="var(--acc-health)" strokeWidth="3" strokeLinecap="round" />
      <path d="M84 60c-8-2-11-10-8-16 7-1 13 5 13 12" fill="color-mix(in srgb, var(--acc-health) 45%, transparent)" />
      <path d="M120 80c0-11 8-19 18-19s18 8 18 19z" fill="color-mix(in srgb, var(--acc-health) 22%, transparent)" />
      <path d="M8 82h144" stroke="color-mix(in srgb, var(--acc-health) 45%, transparent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Bookshelf() {
  const books = [
    { x: 26, h: 34, c: 'var(--acc-journal)' },
    { x: 36, h: 42, c: 'var(--acc-library)' },
    { x: 46, h: 30, c: 'var(--acc-today-2)' },
    { x: 56, h: 40, c: 'var(--acc-plans)' },
    { x: 104, h: 38, c: 'var(--acc-health)' },
    { x: 114, h: 28, c: 'var(--acc-journal)' },
    { x: 124, h: 44, c: 'var(--acc-today)' },
  ];
  return (
    <svg viewBox="0 0 160 96" className="scene" aria-hidden="true">
      {books.map((b) => (
        <rect key={b.x} x={b.x} y={74 - b.h} width="8" height={b.h} rx="3" fill={b.c} opacity=".8" />
      ))}
      <rect x="16" y="74" width="128" height="6" rx="3" fill="color-mix(in srgb, var(--ink) 22%, transparent)" />
      <rect x="70" y="46" width="26" height="28" rx="4" fill="color-mix(in srgb, var(--acc-journal) 35%, transparent)" />
      <path d="M83 46v28" stroke="color-mix(in srgb, var(--ink) 30%, transparent)" strokeWidth="1.5" />
      <path d="M24 84h112" stroke="color-mix(in srgb, var(--ink) 18%, transparent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Bottle() {
  return (
    <svg viewBox="0 0 160 96" className="scene" aria-hidden="true">
      <rect x="64" y="24" width="32" height="12" rx="5" fill="color-mix(in srgb, var(--acc-today) 45%, transparent)" />
      <path d="M68 36h24l8 16v30a8 8 0 0 1-8 8H68a8 8 0 0 1-8-8V52z" fill="color-mix(in srgb, var(--acc-today) 24%, transparent)" stroke="var(--acc-today)" strokeWidth="2.5" />
      <path d="M60 62h40v20a8 8 0 0 1-8 8H68a8 8 0 0 1-8-8z" fill="color-mix(in srgb, var(--acc-today) 55%, transparent)" />
      <path d="M116 40c8 6 8 18 0 24" stroke="color-mix(in srgb, var(--acc-today) 60%, transparent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Jar() {
  return (
    <svg viewBox="0 0 160 96" className="scene" aria-hidden="true">
      <rect x="54" y="22" width="52" height="12" rx="6" fill="color-mix(in srgb, var(--acc-money) 55%, transparent)" />
      <rect x="58" y="34" width="44" height="52" rx="12" fill="color-mix(in srgb, var(--acc-money) 20%, transparent)" stroke="var(--acc-money)" strokeWidth="2.5" />
      <circle cx="74" cy="60" r="6" fill="color-mix(in srgb, var(--acc-money) 60%, transparent)" />
      <circle cx="90" cy="70" r="6" fill="color-mix(in srgb, var(--acc-money) 60%, transparent)" />
      <circle cx="84" cy="52" r="6" fill="color-mix(in srgb, var(--acc-money) 60%, transparent)" />
    </svg>
  );
}

const SCENES: Record<SceneName, () => ReactNode> = {
  sky: Sky,
  mountain: Mountain,
  garden: Garden,
  bookshelf: Bookshelf,
  bottle: Bottle,
  jar: Jar,
};

export function EmptyState({
  scene = 'sky',
  title,
  children,
  action,
}: {
  scene?: SceneName;
  title: string;
  children?: ReactNode;
  /** Optional primary action (a route link or button rendered by the caller). */
  action?: ReactNode;
}) {
  const Scene = SCENES[scene];
  return (
    <div className="empty-state">
      <Scene />
      <div className="empty-state-body">
        <h3 className="empty-state-title">{title}</h3>
        {children ? <p className="empty-state-text">{children}</p> : null}
        {action}
      </div>
    </div>
  );
}

/** Convenience: a pill link used as an EmptyState action. */
export function EmptyAction({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="btn btn-primary empty-action" to={to}>
      {children}
    </Link>
  );
}
