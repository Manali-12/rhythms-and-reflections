import {
  DEFAULT_REMINDERS,
  type CustomReminder,
  type RemindersConfig,
} from '../../api/settings';
import type { Task } from '../hub/types';
import type { TimeBlock } from '../hub/types';

export function normalizeReminders(raw?: RemindersConfig | null): RemindersConfig {
  return {
    ...DEFAULT_REMINDERS,
    ...(raw ?? {}),
    custom: raw?.custom ?? [],
  };
}

function parseHm(hm: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hm.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function inQuietHours(now: Date, cfg: RemindersConfig): boolean {
  const start = parseHm(cfg.quietStart);
  const end = parseHm(cfg.quietEnd);
  if (start == null || end == null) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  if (start === end) return false;
  if (start < end) return mins >= start && mins < end;
  return mins >= start || mins < end;
}

export type ReminderEvent = {
  id: string;
  title: string;
  body: string;
  firedAt: number;
};

const FIRED_KEY = 'rr-reminder-fired';

function firedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    const arr: string[] = raw ? JSON.parse(raw) : [];
    const today = new Date().toISOString().slice(0, 10);
    return new Set(arr.filter((k) => k.startsWith(today)));
  } catch {
    return new Set();
  }
}

function markFired(key: string) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const next = [...firedSet(), key].filter((k) => k.startsWith(today));
    localStorage.setItem(FIRED_KEY, JSON.stringify(next.slice(-80)));
  } catch {
    /* ignore */
  }
}

export function evaluateReminders(opts: {
  now: Date;
  today: string;
  cfg: RemindersConfig;
  tasks: Task[];
  blocks: TimeBlock[];
}): ReminderEvent[] {
  const { now, today, cfg, tasks, blocks } = opts;
  if (inQuietHours(now, cfg)) return [];
  const fired = firedSet();
  const out: ReminderEvent[] = [];
  const mins = now.getHours() * 60 + now.getMinutes();
  const day = now.getDay();

  if (cfg.blockLeadMinutes > 0) {
    for (const b of blocks.filter((x) => x.kind === 'PLANNED')) {
      const [hh, mm] = b.startTime.split(':').map(Number);
      const start = hh * 60 + mm;
      const lead = start - cfg.blockLeadMinutes;
      if (mins === lead) {
        const key = `${today}:block:${b.id}:${lead}`;
        if (!fired.has(key)) {
          markFired(key);
          out.push({
            id: key,
            title: 'Upcoming block',
            body: `${b.title} starts at ${b.startTime} (in ${cfg.blockLeadMinutes} min)`,
            firedAt: Date.now(),
          });
        }
      }
    }
  }

  const digest = parseHm(cfg.todosDigestTime);
  if (digest != null && mins === digest) {
    const open = tasks.filter((t) => t.status !== 'DONE' && t.status !== 'DROPPED');
    if (open.length) {
      const key = `${today}:todos:${digest}`;
      if (!fired.has(key)) {
        markFired(key);
        out.push({
          id: key,
          title: 'Remaining to-dos',
          body: open
            .slice(0, 5)
            .map((t) => t.title)
            .join(' · ') + (open.length > 5 ? ` (+${open.length - 5} more)` : ''),
          firedAt: Date.now(),
        });
      }
    }
  }

  for (const r of cfg.custom.filter((c) => c.enabled)) {
    const t = parseHm(r.time);
    if (t == null || mins !== t) continue;
    if (r.repeat === 'weekdays' && (day === 0 || day === 6)) continue;
    if (r.repeat === 'weekly' && r.weekday != null && day !== r.weekday) continue;
    if (r.repeat === 'once' && r.date && r.date !== today) continue;
    const key = `${today}:custom:${r.id}:${t}`;
    if (fired.has(key)) continue;
    markFired(key);
    out.push({
      id: key,
      title: 'Reminder',
      body: r.label,
      firedAt: Date.now(),
    });
  }

  return out;
}

export async function requestNotifyPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function deliverReminder(ev: ReminderEvent, preferNative: boolean, toastFn: (msg: string) => void) {
  const reduced =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (preferNative && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(ev.title, { body: ev.body, silent: reduced });
      return;
    } catch {
      /* fall through */
    }
  }
  toastFn(`${ev.title}: ${ev.body}`);
}

export function newCustomReminder(partial?: Partial<CustomReminder>): CustomReminder {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `rem_${Date.now()}`,
    label: partial?.label ?? 'New reminder',
    time: partial?.time ?? '09:00',
    repeat: partial?.repeat ?? 'daily',
    enabled: partial?.enabled ?? true,
    weekday: partial?.weekday,
    date: partial?.date,
  };
}
