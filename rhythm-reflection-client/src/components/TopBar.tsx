import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { useSaveSetting } from '../api/settings';
import { RemindersDrawer } from '../features/reminders/RemindersDrawer';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export type Mode = 'light' | 'dark';

const MODE_KEY = 'rr-mode';

/** Current light/dark mode, pre-painted in main.tsx before React mounts. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/**
 * One-click light/dark toggle. Independent of Calm/Punch. Persists to
 * localStorage (pre-paint) and settings.appearance (workspace sync).
 */
function ModeToggle() {
  const [mode, setMode] = useState<Mode>(() => readMode());
  const saveSetting = useSaveSetting();

  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === MODE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) setMode(e.newValue);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggle = () => {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      /* ignore */
    }
    /* Cross-fade the whole shell while the palette swaps (no hard flash).
       data-appearance is the canonical polarity; data-scheme is kept as alias. */
    const root = document.documentElement;
    root.dataset.appearance = next;
    root.dataset.scheme = next;
    root.classList.add('mode-swap');
    window.setTimeout(() => root.classList.remove('mode-swap'), 480);
    saveSetting.mutate({ key: 'appearance', value: next });
  };

  const isDark = mode === 'dark';
  return (
    <button
      type="button"
      className="mode-toggle"
      onClick={toggle}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
    >
      <span className="mode-toggle-thumb" aria-hidden="true">
        <Icon name={isDark ? 'moon' : 'sun'} size={14} strokeWidth={2} />
      </span>
      <span className="mode-toggle-label" aria-hidden="true">
        {isDark ? 'Dark' : 'Light'}
      </span>
    </button>
  );
}

export type UiMode = 'calm' | 'punchy';

const UI_MODE_KEY = 'rr-ui-mode';

/**
 * Compact calm/punchy style switcher, sitting next to the light/dark toggle.
 * Sets `data-mode` on <html> (the tokens.css palette + motion curves read it),
 * persisted to localStorage and pre-painted in main.tsx.
 */
function MoodToggle() {
  const [uiMode, setUiMode] = useState<UiMode>(() => {
    try {
      return localStorage.getItem(UI_MODE_KEY) === 'punchy' ? 'punchy' : 'calm';
    } catch {
      return 'calm';
    }
  });

  const pick = (next: UiMode) => {
    if (next === uiMode) return;
    setUiMode(next);
    try {
      localStorage.setItem(UI_MODE_KEY, next);
    } catch {
      /* ignore */
    }
    const root = document.documentElement;
    root.dataset.mode = next;
    /* same gentle colour cross-fade the light/dark toggle uses */
    root.classList.add('mode-swap');
    window.setTimeout(() => root.classList.remove('mode-swap'), 480);
  };

  return (
    <div className="mood-toggle" role="group" aria-label="Interface style">
      <button
        type="button"
        className={`mood-seg ${uiMode === 'calm' ? 'on' : ''}`}
        aria-pressed={uiMode === 'calm'}
        title="Calm — soft surfaces, silky motion, quiet goal checks"
        onClick={() => pick('calm')}
      >
        Calm
      </button>
      <button
        type="button"
        className={`mood-seg ${uiMode === 'punchy' ? 'on' : ''}`}
        aria-pressed={uiMode === 'punchy'}
        title="Punchy — brighter fills, springy motion, goal sparkles"
        onClick={() => pick('punchy')}
      >
        Punch
      </button>
    </div>
  );
}

export function TopBar({ title, saveState }: { title: string; saveState?: SaveState }) {
  const [remindersOpen, setRemindersOpen] = useState(false);
  const label = saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Error saving' : '';
  return (
    <>
      <header className="topbar">
        <div className="topbar-title">
          {/* Breadcrumb — the brand segment links back to the Home dashboard. */}
          <strong>
            <Link to="/">Rhythm &amp; Reflection</Link>
          </strong>
          / {title}
        </div>
        <div className="topbar-actions">
          {saveState && saveState !== 'idle' && <div className={`save-indicator ${saveState}`}>{label}</div>}
          <button
            type="button"
            className="topbar-bell"
            aria-label="Notifications & reminders"
            title="Notifications & reminders"
            onClick={() => setRemindersOpen(true)}
          >
            <Icon name="bell" size={16} strokeWidth={2} />
          </button>
          <ModeToggle />
          <MoodToggle />
        </div>
      </header>
      <RemindersDrawer open={remindersOpen} onClose={() => setRemindersOpen(false)} />
    </>
  );
}
