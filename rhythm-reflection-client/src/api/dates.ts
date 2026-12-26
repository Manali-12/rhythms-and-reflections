export function todayISO(): string {
  const d = new Date();
  return toISODate(d);
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  if (s === 'today') return new Date();
  if (s === 'current') return new Date();
  return new Date(`${s}T00:00:00`);
}

export function addDays(d: Date, amount: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

export function startOfWeek(d: Date): Date {
  const copy = new Date(d);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function endOfWeek(start: Date): Date {
  return addDays(start, 6);
}

export function formatHumanDate(d: Date): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
}

export function formatShortDate(d: Date): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(d);
}

export function currentMonthParam(): string {
  const d = new Date();
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`;
}

export function currentYearParam(): string {
  return `${new Date().getFullYear()}`;
}

/** Shift a local `YYYY-MM` month key by `delta` months (timezone-safe). */
export function shiftMonthParam(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`;
}

/** Shift a local `YYYY` year key by `delta` years. */
export function shiftYearParam(year: string, delta: number): string {
  return `${Number(year) + delta}`;
}

/** Human label for a `YYYY-MM` key, e.g. "December 2026". */
export function formatMonthParam(month: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    parseISODate(`${month}-01`),
  );
}
