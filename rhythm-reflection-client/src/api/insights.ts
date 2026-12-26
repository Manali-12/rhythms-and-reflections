import { useQuery } from '@tanstack/react-query';
import { api } from './client';

/**
 * Read-only data hooks for the Insights page. All endpoints already exist:
 *  - GET /habit-logs?from&to        (habit check-ins over a range)
 *  - GET /habits                    (habit meta: name, color, isActive)
 *  - GET /daily-entries?from&to     (mood + reflection rows; key matches the
 *                                    `daily-entries-range` invalidation in DayPage)
 *  - GET /milestones                (all milestones, full rows)
 */

export type HabitRow = {
  id: string;
  name: string;
  type: 'CHECKBOX' | 'NUMERIC';
  targetValue: number | null;
  unit: string | null;
  color: string | null;
  isActive: boolean;
  scheduleDays: number[];
  createdAt: string;
};

export type HabitLogRow = {
  habitId: string;
  logDate: string;
  isDone: boolean;
  valueNumeric: number | null;
};

export type DailyEntryRow = {
  id: string;
  entryDate: string;
  memory: string;
  learned: string;
  mood: string | null;
  moodNote: string | null;
};

export type MilestoneRow = {
  id: string;
  title: string;
  horizon: 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'LIFETIME';
  status: 'PLANNED' | 'IN_PROGRESS' | 'DONE';
  color: string | null;
  category: string | null;
  periodDate: string | null;
  progressValue: number | null;
  targetValue: number | null;
  createdAt: string;
  updatedAt: string;
};

/** Habit meta + every log in [from, to] in one query. */
export function useHabitHistory(from: string, to: string) {
  return useQuery({
    queryKey: ['habit-history', from, to],
    queryFn: async () => {
      const [habits, logs] = await Promise.all([
        api.get<HabitRow[]>('/habits'),
        api.get<HabitLogRow[]>(`/habit-logs?from=${from}&to=${to}`),
      ]);
      return { habits, logs };
    },
  });
}

/** Daily entries (moods) in a range — same query key DayPage invalidates. */
export function useMoodEntries(from: string, to: string) {
  return useQuery<DailyEntryRow[]>({
    queryKey: ['daily-entries-range', from, to],
    queryFn: () => api.get(`/daily-entries?from=${from}&to=${to}`),
  });
}

/** All milestones (no date filter) for the movement views. */
export function useAllMilestones() {
  return useQuery<MilestoneRow[]>({
    queryKey: ['milestones-all'],
    queryFn: () => api.get('/milestones'),
  });
}
