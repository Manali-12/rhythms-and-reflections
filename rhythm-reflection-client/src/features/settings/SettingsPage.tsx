import { InfoTooltip } from '../../components/InfoTooltip';
import { useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { TopBar } from '../../components/TopBar';
import { api } from '../../api/client';
import {
  DEFAULT_HORIZON_ICONS,
  DEFAULT_REMINDERS,
  PATTERNS,
  THEMES,
  useSaveSetting,
  useSettings,
  type Appearance,
  type HorizonId,
  type PatternId,
} from '../../api/settings';
import { fetchAccountBirthday, requestBirthdayToken } from '../../api/birthday';
import { readMode } from '../../components/TopBar';
import {
  GOOGLE_CLIENT_ID,
  connectGoogle,
  disconnectGoogle,
  driveMessage,
  getDriveState,
  inspectDriveBackup,
  loadBackupFromDrive,
  runBackupCheck,
} from '../../api/gdrive';
import { signOut, useSessionData } from '../../api/auth';
import { useDriveStatus } from '../../hooks/useDriveBackup';
import { Icon } from '../../components/Icon';
import { RemindersDrawer } from '../reminders/RemindersDrawer';
import { normalizeReminders } from '../reminders/reminders';

const HORIZON_ROWS: { id: HorizonId; label: string }[] = [
  { id: 'home', label: 'Today' },
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'lifetime', label: 'Lifetime' },
  { id: 'insights', label: 'Health' },
  { id: 'finance', label: 'Finance' },
  { id: 'gallery', label: 'Library' },
  { id: 'media', label: 'Playlist' },
  { id: 'journal', label: 'Journal' },
  { id: 'pages', label: 'Custom Pages' },
  { id: 'settings', label: 'Backup & Settings' },
];

/** Quick-pick icons — plus anything the user pastes into the custom field. */
const ICON_CHOICES = [
  '☀️', '🌤️', '🌅', '🌙', '⭐', '🌱', '🗓️', '📅', '♾️', '🎯',
  '🏔️', '🏃', '💪', '📚', '🎨', '🧭', '💭', '🧘', '❤️', '🚀',
  '🏠', '🌿', '🍃', '🔥', '🌊', '🎧', '☕', '🏆', '💎', '🪴',
  '⚙️', '💾', '✨', '🧩', '🪞', '📌',
];

/** Labels for the restore-confirmation counts. */
const RESTORE_LABELS: [key: string, label: string][] = [
  ['tasks', 'Tasks'],
  ['habits', 'Habits'],
  ['habitLogs', 'Check-ins'],
  ['dailyEntries', 'Daily notes'],
  ['timeBlocks', 'Time blocks'],
  ['milestones', 'Milestones'],
  ['goals', 'Goals'],
  ['weeklyReviews', 'Week reviews'],
  ['monthlyReviews', 'Month reviews'],
  ['yearlyReviews', 'Year reviews'],
  ['books', 'Books'],
  ['assets', 'Photo records'],
  ['pages', 'Pages'],
  ['settings', 'Settings'],
];

function restoreCounts(payload: any): { label: string; n: number }[] {
  const data = payload?.data ?? {};
  return RESTORE_LABELS.map(([key, label]) => ({ label, n: Array.isArray(data[key]) ? data[key].length : 0 })).filter(
    (c) => c.n > 0,
  );
}

function formatSaved(ts: number): string {
  return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function SettingsPage() {
  const { data: settings } = useSettings();
  const saveSetting = useSaveSetting();
  const [openPicker, setOpenPicker] = useState<HorizonId | null>(null);
  const [customEmoji, setCustomEmoji] = useState('');
  const [remindersOpen, setRemindersOpen] = useState(false);
  const drive = useDriveStatus();
  const session = useSessionData();
  const [restore, setRestore] = useState<{ payload: any; exportedAt: string | null; mode: 'manual' | 'incoming' } | null>(null);
  const [driveBusy, setDriveBusy] = useState<'connect' | 'restore' | null>(null);
  const reminders = normalizeReminders(settings?.reminders);

  const icons = { ...DEFAULT_HORIZON_ICONS, ...(settings?.horizonIcons ?? {}) };
  const birthday = settings?.birthday ?? '';
  const birthdaySynced = Boolean(settings?.birthdaySynced);
  const hasCustomIcons = HORIZON_ROWS.some((row) => icons[row.id] !== DEFAULT_HORIZON_ICONS[row.id]);
  const [birthdayBusy, setBirthdayBusy] = useState(false);

  const saveIcon = (id: HorizonId, emoji: string) => {
    saveSetting.mutate(
      { key: 'horizonIcons', value: { ...icons, [id]: emoji } },
      { onSuccess: () => toast.success(`Icon updated ${emoji}`), onError: () => toast.error('Could not save icon') },
    );
    setOpenPicker(null);
    setCustomEmoji('');
  };

  const resetAllIcons = () => {
    if (!hasCustomIcons) return;
    saveSetting.mutate(
      { key: 'horizonIcons', value: { ...DEFAULT_HORIZON_ICONS } },
      { onSuccess: () => toast.success('All icons reset to defaults'), onError: () => toast.error('Could not reset icons') },
    );
    setOpenPicker(null);
  };

  const saveBirthday = (value: string, synced = false) => {
    saveSetting.mutate({ key: 'birthday', value });
    saveSetting.mutate(
      { key: 'birthdaySynced', value: synced && Boolean(value) },
      {
        onSuccess: () => {
          if (!value) toast.success('Birthday cleared');
          else if (synced) toast.success('Birthday synced from account 🎂');
          else toast.success('Birthday saved 🎂');
        },
      },
    );
  };

  const refreshBirthdayFromAccount = async () => {
    setBirthdayBusy(true);
    try {
      const token = await requestBirthdayToken();
      const iso = await fetchAccountBirthday(token);
      if (iso) saveBirthday(iso, true);
      else toast.message('No birthday on this account — enter it below');
    } finally {
      setBirthdayBusy(false);
    }
  };

  const download = async () => {
    try {
      const data = await api.get('/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `rr-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup exported 💾');
    } catch {
      toast.error('Could not export backup');
    }
  };

  /* ---------- Google Drive ---------- */

  const connect = async () => {
    setDriveBusy('connect');
    try {
      await connectGoogle();
      // Fresh browser/machine that already has a Drive backup? Offer it before anything overwrites it.
      if (getDriveState().lastHash === null && (await inspectDriveBackup())) {
        const backup = await loadBackupFromDrive();
        setRestore({ payload: backup.payload, exportedAt: backup.exportedAt, mode: 'incoming' });
        return;
      }
      await runBackupCheck(true);
      toast.success('Connected to Google Drive ☁️ — auto-backup is on');
    } catch (err) {
      toast.error(driveMessage(err));
    } finally {
      setDriveBusy(null);
    }
  };

  const openRestore = async () => {
    setDriveBusy('restore');
    try {
      const backup = await loadBackupFromDrive();
      setRestore({ payload: backup.payload, exportedAt: backup.exportedAt, mode: 'manual' });
    } catch (err) {
      toast.error(driveMessage(err));
    } finally {
      setDriveBusy(null);
    }
  };

  const keepCurrent = async () => {
    setRestore(null);
    await runBackupCheck(true);
    toast.success('Keeping your current data — it’s now the version being backed up');
  };

  const doRestore = async () => {
    if (!restore) return;
    setDriveBusy('restore');
    try {
      await download(); // safety copy of current data first — aborts the restore if this fails
      await api.post('/backup/import', restore.payload);
      toast.success('Restored from Drive 🔄');
      window.location.reload();
    } catch {
      toast.error('Restore failed — your current data was not changed');
    } finally {
      setDriveBusy(null);
    }
  };

  return (
    <>
      <TopBar title="Backup & Settings" />
      <div className="content">
        <div className="page-header">
          <div>
            <div className="page-kicker"><Icon name="settings" size={13} strokeWidth={2.2} /> System</div>
            <h1 className="page-title page-title-row">Backup &amp; Settings<InfoTooltip content="Personalise your icons, birthday and theme — then back up to Google Drive or JSON." /></h1>
          </div>
        </div>

        {session && (
          <div className="account-row">
            <div className="account-who">
              <span className="account-avatar">
                {session.user.picture ? <img src={session.user.picture} alt="" /> : (session.user.name || session.user.email).slice(0, 1).toUpperCase()}
              </span>
              <div>
                <div className="account-name">{session.user.name || session.user.email}</div>
                <div className="account-email">{session.user.email}</div>
              </div>
            </div>
            <button className="btn" onClick={signOut}>↩️ Sign out</button>
          </div>
        )}

        <div className="stack">
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title"><span className="emoji"><Icon name="sparkles" size={15} strokeWidth={2.2} /></span> Horizon icons <InfoTooltip content="Pick the emoji shown for each horizon in the sidebar. Reset any override — or all of them — back to defaults." /></h2>
              </div>
              <button
                type="button"
                className="btn btn-small"
                disabled={!hasCustomIcons}
                title={hasCustomIcons ? 'Reset every icon to its default' : 'All icons are already defaults'}
                onClick={resetAllIcons}
              >
                ↺ Reset all
              </button>
            </div>
            <div className="icon-grid">
              {HORIZON_ROWS.map((row) => {
                const isCustom = icons[row.id] !== DEFAULT_HORIZON_ICONS[row.id];
                return (
                <div className="icon-row" key={row.id}>
                  <button
                    type="button"
                    className={`icon-preview ${openPicker === row.id ? 'active' : ''}`}
                    aria-label={`Change ${row.label} icon (currently ${icons[row.id]})`}
                    aria-expanded={openPicker === row.id}
                    onClick={() => setOpenPicker(openPicker === row.id ? null : row.id)}
                  >
                    {icons[row.id]}
                  </button>
                  <span className="icon-label">{row.label}</span>
                  <button
                    type="button"
                    className={`icon-reset ${isCustom ? '' : 'is-default'}`}
                    disabled={!isCustom}
                    title="Reset to default"
                    aria-label={`Reset ${row.label} icon`}
                    onClick={() => saveIcon(row.id, DEFAULT_HORIZON_ICONS[row.id])}
                  >
                    <Icon name="refresh" size={13} strokeWidth={2.2} />
                  </button>
                  {openPicker === row.id && (
                    <div className="icon-popover" role="listbox" aria-label={`${row.label} emoji`}>
                      <div className="icon-choices">
                        {ICON_CHOICES.map((e) => (
                          <button
                            key={e}
                            type="button"
                            className={`emoji-choice ${icons[row.id] === e ? 'active' : ''}`}
                            aria-label={`Use ${e}`}
                            onClick={() => saveIcon(row.id, e)}
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                      <div className="icon-custom">
                        <input
                          type="text"
                          value={customEmoji}
                          maxLength={4}
                          placeholder="Paste any emoji…"
                          aria-label="Custom emoji"
                          onChange={(e) => setCustomEmoji(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-small"
                          disabled={!customEmoji.trim()}
                          onClick={() => saveIcon(row.id, customEmoji.trim())}
                        >
                          Use
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={() => saveIcon(row.id, DEFAULT_HORIZON_ICONS[row.id])}
                          >
                            ↺ Default
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">
                  <span className="emoji"><Icon name="bell" size={15} strokeWidth={2.2} /></span> Notifications &amp; Reminders
                  <InfoTooltip content="Planned block alerts, remaining to-do digests, custom reminders, quiet hours, and browser notification permission. Same controls as the top-bar bell." />
                </h2>
              </div>
              <button type="button" className="btn btn-small" onClick={() => setRemindersOpen(true)}>
                Open center
              </button>
            </div>
            <div className="reminders-settings-summary muted" style={{ fontSize: 13 }}>
              Blocks: {reminders.blockLeadMinutes > 0 ? `${reminders.blockLeadMinutes} min ahead` : 'off'}
              {' · '}
              To-dos: {reminders.todosDigestTime || 'off'}
              {' · '}
              Quiet: {reminders.quietStart}–{reminders.quietEnd}
              {' · '}
              Custom: {reminders.custom.filter((c) => c.enabled).length}/{reminders.custom.length || 0}
            </div>
            <button
              type="button"
              className="btn btn-small"
              style={{ marginTop: 10 }}
              onClick={() =>
                saveSetting.mutate(
                  { key: 'reminders', value: { ...DEFAULT_REMINDERS, custom: [] } },
                  {
                    onSuccess: () => toast.success('Reminders reset to defaults'),
                    onError: () => toast.error('Could not reset reminders'),
                  },
                )
              }
            >
              Reset defaults
            </button>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title"><span className="emoji"><Icon name="heart" size={15} strokeWidth={2.2} /></span> Birthday <InfoTooltip content="Try syncing from your Google account when available — or enter the date manually. Home greets you with confetti on the day." /></h2>
              </div>
              <button
                type="button"
                className="btn btn-small"
                disabled={birthdayBusy}
                onClick={() => void refreshBirthdayFromAccount()}
              >
                {birthdayBusy ? 'Checking…' : '↻ Refresh from account'}
              </button>
            </div>
            <div className="field" style={{ maxWidth: 320 }}>
              <label>Your birthday</label>
              <input
                type="date"
                value={birthday}
                onChange={(e) => saveBirthday(e.target.value, false)}
              />
            </div>
            {birthdaySynced && birthday && (
              <div className="birthday-synced">Synced from account</div>
            )}
            {birthday && (
              <div className="muted" style={{ fontSize: 12.5 }}>
                Saved — expect 🎉 confetti on {new Date(`${birthday}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.
              </div>
            )}
            {!birthday && (
              <div className="muted" style={{ fontSize: 12.5 }}>
                Email alone doesn’t carry a birthday — sync from Google or type it in.
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title"><span className="emoji"><Icon name="sun" size={15} strokeWidth={2.2} /></span> Theme <InfoTooltip content="Curated, low-fatigue moods — each with coordinated light and dark variants. Calm/Punch stays independent of Light/Dark." /></h2>
              </div>
            </div>

            <div className="section-label" style={{ marginTop: 4 }}>Appearance</div>
            <div className="appearance-row" role="radiogroup" aria-label="Light or dark">
              {([
                { id: 'light' as Appearance, label: 'Light', icon: 'sun' as const },
                { id: 'dark' as Appearance, label: 'Dark', icon: 'moon' as const },
              ]).map((opt) => {
                const active = (settings?.appearance ?? readMode()) === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`appearance-pill ${active ? 'active' : ''}`}
                    onClick={() => {
                      const root = document.documentElement;
                      root.dataset.appearance = opt.id;
                      root.dataset.scheme = opt.id;
                      try {
                        localStorage.setItem('rr-mode', opt.id);
                      } catch {
                        /* ignore */
                      }
                      saveSetting.mutate(
                        { key: 'appearance', value: opt.id },
                        {
                          onSuccess: () => toast.success(`${opt.label} mode saved`),
                          onError: () => toast.error('Could not save appearance'),
                        },
                      );
                    }}
                  >
                    <Icon name={opt.icon} size={14} strokeWidth={2.2} /> {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="section-label">Mood palette</div>
            <div className="theme-grid" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => {
                const active = (settings?.theme ?? 'cream') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`theme-card ${active ? 'active' : ''}`}
                    onClick={() =>
                      saveSetting.mutate(
                        { key: 'theme', value: t.id },
                        {
                          onSuccess: () => toast.success(`${t.emoji} ${t.name} theme applied`),
                          onError: () => toast.error('Could not save theme'),
                        },
                      )
                    }
                  >
                    <span className="theme-preview" aria-hidden="true">
                      {t.stops.map((c) => (
                        <span key={c} className="theme-swatch" style={{ background: c }} />
                      ))}
                    </span>
                    <span className="theme-name">
                      {t.emoji} {t.name} {active && <span className="theme-check">✓</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="section-label" style={{ marginTop: 16 }}>Surface pattern</div>
            <p className="muted" style={{ fontSize: 12.5, margin: '0 0 10px' }}>
              Optional low-contrast texture — CSS-only, never hurts readability.
            </p>
            <div className="pattern-grid" role="radiogroup" aria-label="Surface pattern">
              {PATTERNS.map((p) => {
                const active = (settings?.pattern ?? 'none') === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`pattern-card ${active ? 'active' : ''}`}
                    data-pattern-preview={p.id}
                    onClick={() => {
                      document.documentElement.dataset.pattern = p.id;
                      try {
                        localStorage.setItem('rr-pattern', p.id);
                      } catch {
                        /* ignore */
                      }
                      saveSetting.mutate(
                        { key: 'pattern', value: p.id as PatternId },
                        {
                          onSuccess: () => toast.success(`${p.name} pattern applied`),
                          onError: () => toast.error('Could not save pattern'),
                        },
                      );
                    }}
                  >
                    <span className="pattern-preview" aria-hidden="true" />
                    <span className="pattern-name">
                      {p.name} {active && <span className="theme-check">✓</span>}
                    </span>
                    <span className="muted" style={{ fontSize: 11.5 }}>{p.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title"><span className="emoji"><Icon name="cloud" size={15} strokeWidth={2.2} /></span> Google Drive auto-backup <InfoTooltip content="Your data saves automatically into a “Rhythm & Reflection” folder in your own Drive — restore it from any device." /></h2>
              </div>
              {drive.phase !== 'disabled' && drive.phase !== 'disconnected' && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn" onClick={openRestore} disabled={driveBusy !== null}>🔄 Restore</button>
                  <button className="btn" onClick={disconnectGoogle}>Disconnect</button>
                </div>
              )}
            </div>

            {!GOOGLE_CLIENT_ID ? (
              <div className="drive-setup">
                <strong>⚙️ One-time setup (free, ~3 minutes):</strong>
                <ol>
                  <li>Open <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">console.cloud.google.com</a> → <em>New Project</em> (e.g. “R&amp;R”).</li>
                  <li><em>APIs &amp; Services → Library</em> → enable <strong>Google Drive API</strong>.</li>
                  <li><em>APIs &amp; Services → OAuth consent screen</em> → External → fill in the app name and your email → add your Gmail under <em>Test users</em>.</li>
                  <li><em>APIs &amp; Services → Credentials → Create Credentials → OAuth client ID</em> → type <strong>Web application</strong> → add <code>http://localhost:5174</code> under <em>Authorized JavaScript origins</em> → Create.</li>
                  <li>Copy the Client ID into <code>client/.env</code> as <code>VITE_GOOGLE_CLIENT_ID=…</code> and restart the dev server.</li>
                </ol>
              </div>
            ) : drive.phase === 'disconnected' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={connect} disabled={driveBusy !== null}>
                  {driveBusy === 'connect' ? 'Connecting…' : '🔑 Sign in with Google'}
                </button>
                <span className="muted" style={{ fontSize: 12.5, maxWidth: 460 }}>
                  Google grants this app access <strong>only to files it creates</strong> (the “drive.file” scope) — it can’t see or touch anything else in your Drive.
                </span>
              </div>
            ) : (
              <div className="drive-status" data-phase={drive.phase}>
                {drive.phase === 'reauth' ? (
                  <>
                    ⚠️ Google sign-in expired —{' '}
                    <button className="btn btn-small" onClick={connect}>Reconnect</button>
                  </>
                ) : drive.phase === 'saving' ? (
                  <>☁️ Saving your latest changes…</>
                ) : drive.phase === 'error' ? (
                  <>⚠️ Backup failed: {drive.error ?? 'unknown error'} — it will retry automatically.</>
                ) : (
                  <>
                    ✅ Auto-backup on
                    {drive.lastSavedAt ? ` · last saved ${formatSaved(drive.lastSavedAt)}` : ' · waiting for changes'}
                  </>
                )}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title"><span className="emoji"><Icon name="download" size={15} strokeWidth={2.2} /></span> Backup</h2>
              <button className="btn btn-primary" onClick={download}>⬇️ Export JSON</button>
            </div>
            <div className="empty-note" style={{ background: '#fff6e8', color: '#7a5c33' }}>
              <strong>Note:</strong> Images are skipped in backup for v0.1. This export includes database records only; uploaded photo files are not included and cannot be restored from this file yet.
            </div>
          </section>
        </div>

        <AnimatePresence>
          {restore && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRestore(null)}>
              <motion.div
                className="modal"
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 10, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                <h2 style={{ marginTop: 0 }}>
                  {restore.mode === 'incoming' ? '☁️ Backup found in your Drive' : '☁️ Restore from Drive'}
                </h2>
                <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>
                  {restore.exportedAt
                    ? `Backup from ${new Date(restore.exportedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
                    : 'Backup file'}
                </p>
                <div className="restore-grid">
                  {restoreCounts(restore.payload).map((c) => (
                    <div className="restore-count" key={c.label}>
                      <strong>{c.n}</strong>
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
                <div className="empty-note" style={{ background: '#fff6e8', color: '#7a5c33' }}>
                  <strong>This replaces ALL current data</strong> in the app with this backup. A JSON safety copy of your current data downloads first.
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                  <button className="btn" onClick={() => setRestore(null)}>Cancel</button>
                  {restore.mode === 'incoming' && (
                    <button className="btn" onClick={keepCurrent} disabled={driveBusy !== null}>Keep my current data</button>
                  )}
                  <button className="btn btn-primary" onClick={doRestore} disabled={driveBusy !== null}>
                    {driveBusy === 'restore' ? 'Restoring…' : '⬇️ Safety copy + restore'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <RemindersDrawer open={remindersOpen} onClose={() => setRemindersOpen(false)} />
      </div>
    </>
  );
}
