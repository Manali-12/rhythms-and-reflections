import { useEffect, useRef, useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { HubPage } from '../features/hub/HubPage';
import { DayPage } from '../features/day/DayPage';
import { WeekPage } from '../features/week/WeekPage';
import { MonthPage } from '../features/month/MonthPage';
import { YearPage } from '../features/year/YearPage';
import { LifetimePage } from '../features/lifetime/LifetimePage';
import { InsightsPage } from '../features/insights/InsightsPage';
import { GalleryPage } from '../features/gallery/GalleryPage';
import { JournalPage } from '../features/journal/JournalPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { CustomPagesPage, useCustomPageNav } from '../features/pages/CustomPagesPage';
import { FinancePage } from '../features/finance/FinancePage';
import { MediaShelvesPage } from '../features/media/MediaShelvesPage';
import {
  DEFAULT_HORIZON_ICONS,
  PATTERN_IDS,
  THEME_IDS,
  useHorizonIcons,
  useSettings,
  type HorizonId,
  type PatternId,
} from '../api/settings';
import { hydrateCustomMoods } from '../lib/moods';
import { Icon, type IconName } from '../components/Icon';
import { useDriveAutoBackup } from '../hooks/useDriveBackup';
import { useReminders } from '../features/reminders/useReminders';
import { restoreSession, useSession } from '../api/auth';
import { AuthPage } from './AuthPage';

/* -------------------------------------------------------------------------- */
/* Navigation: Time · Workspace · Custom Pages · Backup & Settings.            */
/* -------------------------------------------------------------------------- */

type NavEntry = {
  id: HorizonId;
  text: string;
  to: string;
  end?: boolean;
  icon: IconName;
  /** CSS custom property for the section accent (nav chip, active pill, badges). */
  accent: string;
};

/** 1 · Time horizons — flat list, shared active pill. */
const TIME_HORIZONS: NavEntry[] = [
  { id: 'home', text: 'Today', to: '/', end: true, icon: 'sun', accent: 'var(--acc-today)' },
  { id: 'day', text: 'Day', to: '/day/today', icon: 'clock', accent: 'var(--acc-plans)' },
  { id: 'week', text: 'Week', to: '/week/current', icon: 'calendar', accent: 'var(--acc-plans)' },
  { id: 'month', text: 'Month', to: '/month/current', icon: 'grid', accent: 'var(--acc-plans)' },
  { id: 'year', text: 'Year', to: '/year/current', icon: 'compass', accent: 'var(--acc-plans)' },
  { id: 'lifetime', text: 'Lifetime', to: '/lifetime', icon: 'mountain', accent: 'var(--acc-plans)' },
];

/** 2 · Workspace — Health / Finance / Library / Playlist / Journal. */
const WORKSPACE: NavEntry[] = [
  { id: 'insights', text: 'Health', to: '/insights', icon: 'heart', accent: 'var(--acc-health)' },
  { id: 'finance', text: 'Finance', to: '/finance', icon: 'wallet', accent: 'var(--acc-money)' },
  { id: 'gallery', text: 'Library', to: '/gallery', icon: 'image', accent: 'var(--acc-library)' },
  { id: 'media', text: 'Playlist', to: '/media', icon: 'play', accent: 'var(--acc-plans)' },
  { id: 'journal', text: 'Journal', to: '/journal', icon: 'journal', accent: 'var(--acc-journal)' },
];

/** Mobile bottom bar: four primary sections + "More" (opens the full drawer). */
const BOTTOM_NAV: NavEntry[] = [
  TIME_HORIZONS[0],
  TIME_HORIZONS[1],
  WORKSPACE[0],
  WORKSPACE.find((w) => w.id === 'journal')!,
];

/**
 * A nav glyph: the user's customised emoji still wins (settings → icons);
 * otherwise the v2 default is the stroke icon in a soft tinted chip.
 */
function NavGlyph({ id, icon, icons, size = 17 }: { id: HorizonId; icon: IconName; icons: Record<HorizonId, string>; size?: number }) {
  const custom = icons[id] && icons[id] !== DEFAULT_HORIZON_ICONS[id];
  if (custom) {
    return (
      <span className="nav-emoji" aria-hidden="true">
        {icons[id]}
      </span>
    );
  }
  return (
    <span className="nav-chip" aria-hidden="true">
      <Icon name={icon} size={size} />
    </span>
  );
}

function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('rr-sidebar') === 'collapsed');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(() => {
    try {
      return localStorage.getItem('rr-nav-pages') === 'open';
    } catch {
      return false;
    }
  });
  const icons = useHorizonIcons();
  const { data: settings } = useSettings();
  const customPages = useCustomPageNav().filter(
    (p) => p.preset !== 'finances' && p.template !== 'finances' && p.title.trim().toLowerCase() !== 'finances',
  );
  useDriveAutoBackup(); // Google Drive auto-backup: save-on-change while the app is open
  useReminders();

  const togglePages = () => {
    setPagesOpen((v) => {
      const next = !v;
      try {
        localStorage.setItem('rr-nav-pages', next ? 'open' : 'collapsed');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const openNewPage = () => {
    setPagesOpen(true);
    try {
      localStorage.setItem('rr-nav-pages', 'open');
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event('rr-open-new-page'));
    navigate('/pages?new=1');
  };

  /* Keep Custom Pages open when the active route is under /pages. */
  useEffect(() => {
    if (!location.pathname.startsWith('/pages')) return;
    setPagesOpen(true);
    try {
      localStorage.setItem('rr-nav-pages', 'open');
    } catch {
      /* ignore */
    }
  }, [location.pathname]);

  /* theme: apply as data-theme on <html>; mirror to localStorage so the next
     load paints the right colours before settings arrive (see main.tsx). */
  const theme = settings?.theme && THEME_IDS.includes(settings.theme) ? settings.theme : 'cream';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('rr-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  /* appearance (light/dark) — independent of Calm/Punch; dual-write scheme + appearance. */
  useEffect(() => {
    if (!settings?.appearance) return;
    const next = settings.appearance === 'dark' ? 'dark' : 'light';
    const root = document.documentElement;
    root.dataset.appearance = next;
    root.dataset.scheme = next;
    try {
      localStorage.setItem('rr-mode', next);
    } catch {
      /* ignore */
    }
  }, [settings?.appearance]);

  /* optional surface pattern */
  const pattern: PatternId =
    settings?.pattern && (PATTERN_IDS as readonly string[]).includes(settings.pattern) ? settings.pattern : 'none';
  useEffect(() => {
    document.documentElement.dataset.pattern = pattern;
    try {
      localStorage.setItem('rr-pattern', pattern);
    } catch {
      /* ignore */
    }
  }, [pattern]);

  useEffect(() => {
    if (settings?.customMoods) hydrateCustomMoods(settings.customMoods);
  }, [settings?.customMoods]);

  useEffect(() => {
    localStorage.setItem('rr-sidebar', collapsed ? 'collapsed' : 'open');
  }, [collapsed]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const isCurrent = (entry: NavEntry) =>
    entry.end ? location.pathname === entry.to : location.pathname.startsWith(entry.to);

  return (
    <div className={`app-shell ${collapsed ? 'collapsed' : ''}`}>
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside
        className={`sidebar ${drawerOpen ? 'drawer-open' : ''} ${hoverOpen ? 'hover-open' : ''}`}
        onMouseEnter={() => {
          if (collapsed && !drawerOpen) setHoverOpen(true);
        }}
        onMouseLeave={() => setHoverOpen(false)}
      >
        <div className="brand">
          <span className="brand-emoji brand-emoji-icon">
            <Icon name="sparkles" size={20} strokeWidth={2} />
          </span>
          <div className="brand-text">
            <div className="brand-mark">Rhythm &amp; Reflection</div>
            <div className="brand-sub">Plan. Reflect. Repeat.</div>
          </div>
          <button
            className="sidebar-toggle"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
            onClick={() => setCollapsed((v) => !v)}
          >
            <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} size={14} strokeWidth={2} />
          </button>
        </div>

        <nav className="nav-groups" aria-label="Sections">
          {/* 1 · Time horizons */}
          <div className="nav-group" style={{ '--nav-accent': 'var(--acc-plans)' } as React.CSSProperties}>
            <div className="nav-label">Time Horizons</div>
            {TIME_HORIZONS.map((entry) => (
              <NavLink
                key={entry.to}
                to={entry.to}
                end={entry.end}
                title={entry.text}
                style={{ '--nav-accent': entry.accent } as React.CSSProperties}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <NavGlyph id={entry.id} icon={entry.icon} icons={icons} />
                <span className="nav-text">{entry.text}</span>
              </NavLink>
            ))}
          </div>

          {/* 2 · Workspace */}
          <div className="nav-group nav-group-divided" style={{ '--nav-accent': 'var(--acc-health)' } as React.CSSProperties}>
            <div className="nav-label">Workspace</div>
            {WORKSPACE.map((entry) => (
              <NavLink
                key={entry.to}
                to={entry.to}
                title={entry.text}
                style={{ '--nav-accent': entry.accent } as React.CSSProperties}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <NavGlyph id={entry.id} icon={entry.icon} icons={icons} />
                <span className="nav-text">{entry.text}</span>
              </NavLink>
            ))}
          </div>

          {/* 3 · Custom pages (collapsed by default) */}
          <div className="nav-group nav-group-divided" style={{ '--nav-accent': 'var(--acc-library)' } as React.CSSProperties}>
            <button
              type="button"
              className={`nav-label nav-label-toggle ${pagesOpen ? 'open' : ''}`}
              aria-expanded={pagesOpen}
              onClick={togglePages}
            >
              <span>Custom Pages</span>
              <Icon name={pagesOpen ? 'chevron-down' : 'chevron-right'} size={13} strokeWidth={2.2} />
            </button>
            {pagesOpen && (
              <div className="nav-pages-body">
                {customPages.slice(0, 8).map((page) => (
                  <NavLink
                    key={page.id}
                    to={`/pages/${page.id}`}
                    title={page.title}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="nav-emoji" aria-hidden="true">
                      {page.icon}
                    </span>
                    <span className="nav-text">{page.pinned ? `📌 ${page.title}` : page.title}</span>
                  </NavLink>
                ))}
                <NavLink
                  to="/pages"
                  end
                  title="All custom pages"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <NavGlyph id="pages" icon="layers" icons={icons} />
                  <span className="nav-text">All pages</span>
                </NavLink>
                <button type="button" title="New page" className="nav-link nav-link-new" onClick={openNewPage}>
                  <span className="nav-chip" aria-hidden="true">
                    <Icon name="plus" size={15} />
                  </span>
                  <span className="nav-text">New page</span>
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* 4 · Sticky settings */}
        <nav className="nav-footer" aria-label="System">
          <NavLink
            to="/settings/backup"
            title="Backup & Settings"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            style={{ '--nav-accent': 'var(--ink-3)' } as React.CSSProperties}
          >
            <NavGlyph id="settings" icon="settings" icons={icons} />
            <span className="nav-text">Backup &amp; Settings</span>
          </NavLink>
        </nav>
      </aside>

      <main className="main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile: bottom bar for the four primary sections + More (full drawer). */}
      <nav className="bottom-nav" aria-label="Primary">
        {BOTTOM_NAV.map((section) => {
          const active = isCurrent(section);
          return (
            <NavLink
              key={section.id}
              to={section.to}
              end={section.end}
              className={`bottom-link ${active ? 'active' : ''}`}
              style={{ '--nav-accent': section.accent } as React.CSSProperties}
              aria-current={active ? 'page' : undefined}
            >
              <span className="bottom-glyph">
                <NavGlyph id={section.id} icon={section.icon} icons={icons} size={19} />
              </span>
              <span className="bottom-label">{section.text}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          className={`bottom-link ${drawerOpen ? 'active' : ''}`}
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerOpen}
        >
          <span className="bottom-glyph">
            <span className="nav-chip">
              <Icon name="more" size={19} />
            </span>
          </span>
          <span className="bottom-label">More</span>
        </button>
      </nav>
    </div>
  );
}

export function App() {
  const status = useSession();
  const queryClient = useQueryClient();
  const prevStatus = useRef(status);

  // Validate a stored session once at boot (clears it if the server says no).
  useEffect(() => {
    void restoreSession();
  }, []);

  // Switching users (sign-out → sign-in, or expiry) must not leak the previous
  // user's cached queries into the new session.
  useEffect(() => {
    if (prevStatus.current !== status) {
      prevStatus.current = status;
      queryClient.clear();
    }
  }, [status, queryClient]);

  if (status === 'loading') {
    return (
      <div className="auth-screen">
        <div className="auth-loading">🌿 Opening your space…</div>
      </div>
    );
  }
  if (status === 'anonymous') return <MotionConfig reducedMotion="user"><AuthPage /></MotionConfig>;

  return (
    <MotionConfig reducedMotion="user">
      <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HubPage />} />
        {/* bare horizon paths redirect to their current period */}
        <Route path="/day" element={<Navigate to="/day/today" replace />} />
        <Route path="/week" element={<Navigate to="/week/current" replace />} />
        <Route path="/month" element={<Navigate to="/month/current" replace />} />
        <Route path="/year" element={<Navigate to="/year/current" replace />} />
        <Route path="/day/:date" element={<DayPage />} />
        <Route path="/week/:start" element={<WeekPage />} />
        <Route path="/month/:month" element={<MonthPage />} />
        <Route path="/year/:year" element={<YearPage />} />
        <Route path="/lifetime" element={<LifetimePage />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/media" element={<MediaShelvesPage />} />
        <Route path="/playlist" element={<Navigate to="/media?shelf=playlist" replace />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route path="/pages" element={<CustomPagesPage />} />
        <Route path="/pages/:pageId" element={<CustomPagesPage />} />
        <Route path="/settings/backup" element={<SettingsPage />} />
      </Route>
      </Routes>
    </MotionConfig>
  );
}
