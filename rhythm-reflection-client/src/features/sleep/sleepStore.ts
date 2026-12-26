import {
  DEFAULT_SLEEP,
  type SleepData,
  type SleepNap,
  type SleepRecord,
} from '../../api/settings';

export function normalizeSleep(raw?: SleepData | null): SleepData {
  return {
    ...DEFAULT_SLEEP,
    ...(raw ?? {}),
    records: raw?.records ?? {},
  };
}

export function getSleepRecord(data: SleepData, dateKey: string): SleepRecord | null {
  return data.records[dateKey] ?? null;
}

/** Duration in hours, handling overnight (start > end). */
export function sleepDurationHours(startHour: number, endHour: number): number {
  if (Number.isNaN(startHour) || Number.isNaN(endHour)) return 0;
  if (endHour >= startHour) return endHour - startHour;
  return 24 - startHour + endHour;
}

export function recordTotalHours(rec: SleepRecord): number {
  const main = sleepDurationHours(rec.startHour, rec.endHour);
  const naps = (rec.naps ?? []).reduce((s, n) => s + sleepDurationHours(n.startHour, n.endHour), 0);
  return main + naps;
}

/** Expand a sleep span into hour indices (0–23) covered on a given dateKey. */
export function hoursCoveredOnDate(rec: SleepRecord, dateKey: string): Set<number> {
  const out = new Set<number>();
  const addSpan = (start: number, end: number, ownsStart: boolean) => {
    /* Overnight: hours from start→24 belong to the night of dateKey if ownsStart,
       hours 0→end belong to the morning of dateKey if !ownsStart / same dateKey. */
    if (end >= start) {
      for (let h = Math.floor(start); h < Math.ceil(end) && h < 24; h++) out.add(h);
      return;
    }
    if (ownsStart) {
      for (let h = Math.floor(start); h < 24; h++) out.add(h);
    } else {
      for (let h = 0; h < Math.ceil(end) && h < 24; h++) out.add(h);
    }
  };

  /* Convention: dateKey is the wake / morning day for overnight sleep.
     So overnight 23→7 on dateKey fills night hours from previous calendar day
     conceptually, but we paint both ends on this dateKey's 24h tile for editing:
     tiles 23–23 and 0–6. */
  if (rec.dateKey === dateKey) {
    if (rec.endHour >= rec.startHour) {
      addSpan(rec.startHour, rec.endHour, true);
    } else {
      for (let h = Math.floor(rec.startHour); h < 24; h++) out.add(h);
      for (let h = 0; h < Math.ceil(rec.endHour) && h < 24; h++) out.add(h);
    }
    for (const nap of rec.naps ?? []) {
      if (nap.endHour >= nap.startHour) addSpan(nap.startHour, nap.endHour, true);
      else {
        for (let h = Math.floor(nap.startHour); h < 24; h++) out.add(h);
        for (let h = 0; h < Math.ceil(nap.endHour) && h < 24; h++) out.add(h);
      }
    }
  }
  return out;
}

/** Build / update main sleep from a contiguous selection of hours (0–23). */
export function selectionToSleep(
  dateKey: string,
  hours: number[],
  prev?: SleepRecord | null,
): SleepRecord | null {
  const sorted = [...new Set(hours)].filter((h) => h >= 0 && h < 24).sort((a, b) => a - b);
  if (sorted.length === 0) {
    if (!prev) return null;
    return { ...prev, startHour: 0, endHour: 0, naps: prev.naps };
  }

  /* Prefer overnight wrap when selection includes both late night and early morning. */
  const hasLate = sorted.some((h) => h >= 18);
  const hasEarly = sorted.some((h) => h <= 10);
  if (hasLate && hasEarly && sorted.length > 1) {
    const night = sorted.filter((h) => h >= 12);
    const morning = sorted.filter((h) => h < 12);
    const startHour = Math.min(...night);
    const endHour = Math.max(...morning) + 1;
    return {
      dateKey,
      startHour,
      endHour: Math.min(24, endHour),
      naps: prev?.naps,
    };
  }

  const startHour = sorted[0];
  const endHour = sorted[sorted.length - 1] + 1;
  return {
    dateKey,
    startHour,
    endHour: Math.min(24, endHour),
    naps: prev?.naps,
  };
}

export function upsertSleepRecord(data: SleepData, record: SleepRecord | null, dateKey: string): SleepData {
  const records = { ...data.records };
  if (!record || (record.startHour === 0 && record.endHour === 0 && !(record.naps?.length))) {
    delete records[dateKey];
  } else {
    records[dateKey] = { ...record, dateKey };
  }
  return { records, version: (data.version ?? 1) + 1 };
}

export function newNap(startHour: number, endHour: number): SleepNap {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `nap_${Date.now()}`,
    startHour,
    endHour,
  };
}

/** Average nightly hours + consistency (% nights with ≥6h) over a year. */
export function yearSleepStats(data: SleepData, year: string): { avg: number; nights: number; consistency: number } {
  const keys = Object.keys(data.records).filter((k) => k.startsWith(`${year}-`));
  if (!keys.length) return { avg: 0, nights: 0, consistency: 0 };
  let total = 0;
  let ok = 0;
  for (const k of keys) {
    const h = recordTotalHours(data.records[k]);
    total += h;
    if (h >= 6) ok += 1;
  }
  return {
    avg: total / keys.length,
    nights: keys.length,
    consistency: Math.round((ok / keys.length) * 100),
  };
}

export function hourLabel(h: number): string {
  const hh = Math.floor(h) % 24;
  const am = hh < 12;
  const display = hh % 12 === 0 ? 12 : hh % 12;
  return `${display}${am ? 'a' : 'p'}`;
}
