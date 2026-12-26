/** Shared shapes for the Today (Hub) dashboard widgets. */

export type TaskStatus = 'PLANNED' | 'PENDING' | 'DONE' | 'DROPPED';

export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  periodStart: string;
  isPriority: boolean;
  sortOrder: number;
  dueDate?: string | null;
  notes?: string;
};

export type DayResponse = { date: string; tasks: Task[]; carryOver: Task[] };

export type TimeBlock = {
  id: string;
  entryDate: string;
  kind: 'PLANNED' | 'ACTUAL';
  startTime: string;
  endTime: string | null;
  title: string;
  category: 'PRODUCTIVE' | 'NEUTRAL' | 'REST' | 'WASTE';
  notes: string;
};

export type DailyEntry = {
  memory: string;
  learned: string;
  mood: string;
  moodNote?: string;
  highlights: string[];
};

/** Which slice of the day the hero + widget set follows. */
export type Part = 'morning' | 'afternoon' | 'evening' | 'night';

export const BLOCK_EMOJI: Record<TimeBlock['category'], string> = {
  PRODUCTIVE: '🟢',
  REST: '🔵',
  NEUTRAL: '🟡',
  WASTE: '🔴',
};

export function partOfDay(hour: number): Part {
  if (hour >= 22 || hour < 5) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

/** `HH:MM` → minutes since midnight (invalid input → 0). */
export function hhmmToMinutes(value: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return 0;
  return Math.min(24 * 60, Number(m[1]) * 60 + Number(m[2]));
}
