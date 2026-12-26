import type { PrismaService } from '../../database/prisma.service.js';

/**
 * 🔗 Dashboard widget ↔ habit two-way sync.
 *
 * A habit can be linked to a dashboard counter (`habits.counter_key`, set from
 * the “Show on dashboard as” picker in the habit form). Once linked, BOTH
 * directions write the same underlying number:
 *
 *   • widget bump  → `mergeCounters` calls `syncCountersToHabits`
 *   • habit tick   → `upsertLog`     calls `syncHabitLogToCounter`
 *
 * Each side writes the other's storage DIRECTLY (no HTTP loop, no recursion).
 *
 * Units: the 💧/🚶/📝 widgets and their habits share a number, but the study
 * widget counts MINUTES while the seeded “2 hrs study” habit counts HOURS —
 * so `study` converts (120 min ↔ 2 hrs). Any other pair copies the number.
 */

const WIDGET_KEYS = [
  'water',
  'steps',
  'study',
  'meds',
  'chores',
  'jobs',
  'gratitude',
  'sleep',
  'reading',
  'outside',
] as const;

/** Widget counter value → habit log value (study: minutes → hours). */
const TO_HABIT: Record<string, (v: number) => number> = {
  study: (v) => Math.round((v / 60) * 100) / 100,
};

/** Habit log value → widget counter value (study: hours → minutes). */
const TO_WIDGET: Record<string, (v: number) => number> = {
  study: (v) => Math.round(v * 60),
};

export function toHabitValue(key: string, value: number): number {
  return (TO_HABIT[key] ?? ((v: number) => v))(value);
}

export function toWidgetValue(key: string, value: number): number {
  return (TO_WIDGET[key] ?? ((v: number) => v))(value);
}

type HabitRow = {
  id: string;
  counterKey: string | null;
  type: string;
  targetValue: number | null;
};

type LogRow = { valueNumeric: number | null; isDone: boolean };

/**
 * Widget counters changed for `date` (`YYYY-MM-DD`) → mirror the value into
 * every habit linked to one of the patched keys.
 *
 * Numeric habits: the number is copied (converted) and the habit ticks when it
 * reaches its target — but a widget value below the target NEVER unticks a day
 * the user already checked (same rule as the Month grid).
 * Checkbox habits: widget > 0 ticks, 0 unticks.
 */
export async function syncCountersToHabits(
  prisma: PrismaService,
  ws: string,
  date: string,
  patch: Record<string, number>,
): Promise<void> {
  const keys = Object.keys(patch).filter((k) => (WIDGET_KEYS as readonly string[]).includes(k));
  if (keys.length === 0) return;

  const habits = await prisma.habit.findMany({
    where: { workspaceId: ws, counterKey: { in: keys } },
  });
  if (habits.length === 0) return;

  const logDate = new Date(`${date}T00:00:00.000Z`);
  for (const habit of habits) {
    const key = habit.counterKey as string;
    const raw = patch[key];
    if (typeof raw !== 'number') continue;

    if (habit.type === 'CHECKBOX') {
      const isDone = raw > 0;
      await prisma.habitLog.upsert({
        where: { habitId_logDate: { habitId: habit.id, logDate } },
        create: { habitId: habit.id, logDate, valueNumeric: null, isDone },
        update: { valueNumeric: null, isDone },
      });
      continue;
    }

    const value = toHabitValue(key, raw);
    const reachedTarget = habit.targetValue != null && value >= habit.targetValue;
    await prisma.habitLog.upsert({
      where: { habitId_logDate: { habitId: habit.id, logDate } },
      create: { habitId: habit.id, logDate, valueNumeric: value, isDone: reachedTarget },
      // only ever tick from here — never untick a checked day
      update: { valueNumeric: value, ...(reachedTarget ? { isDone: true } : {}) },
    });
  }
}

/**
 * A habit log was saved for `date` (`YYYY-MM-DD`) → mirror its final value
 * into the linked dashboard counter (value-for-value: what you log is what the
 * widget shows; a numeric tick without a logged number counts its target).
 */
export async function syncHabitLogToCounter(
  prisma: PrismaService,
  ws: string,
  date: string,
  habit: HabitRow,
  log: LogRow,
): Promise<void> {
  const key = habit.counterKey;
  if (!key) return;

  const value =
    log.valueNumeric != null
      ? toWidgetValue(key, log.valueNumeric)
      : log.isDone
        ? toWidgetValue(key, habit.targetValue ?? 1)
        : 0;
  const clean = Math.max(0, Math.round(value));

  const entryDate = new Date(`${date}T00:00:00.000Z`);
  // same find-then-create race as mergeCounters: on a fresh day a concurrent
  // widget click may create the row first — P2002 means "it exists now"
  try {
    await prisma.dailyEntry.upsert({
      where: { workspaceId_entryDate: { workspaceId: ws, entryDate } },
      create: { workspaceId: ws, entryDate, counters: { [key]: clean } },
      update: {},
    });
  } catch (e) {
    if ((e as { code?: string })?.code !== 'P2002') throw e;
  }
  // same atomic `jsonb ||` merge the widget endpoint uses
  await prisma.$executeRaw`
    UPDATE "daily_entries"
    SET "counters" = COALESCE("counters", '{}'::jsonb) || ${JSON.stringify({ [key]: clean })}::jsonb,
        "updated_at" = NOW()
    WHERE "workspace_id" = ${ws} AND "entry_date" = ${date}::date
  `;
}

/** Widget keys a habit can link to (mirrors the dashboard starter set). */
export const LINKABLE_WIDGETS = WIDGET_KEYS;
