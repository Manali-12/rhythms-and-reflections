import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { MoodPicker } from '../day/MoodPicker';
import { useDebounced } from '../../hooks/useDebounced';
import type { DailyEntry } from './types';

/**
 * Compact “Today’s mood” — mood chips synced to DailyEntry for `dateKey`
 * (same store as Day → Reflect).
 */
export function HubMoodRail({ dateKey }: { dateKey: string }) {
  const qc = useQueryClient();
  const { data: entry } = useQuery<DailyEntry | null>({
    queryKey: ['daily-entry', dateKey],
    queryFn: () => api.get(`/daily-entries/${dateKey}`),
  });

  const mutation = useMutation({
    mutationFn: (patch: Partial<DailyEntry>) => {
      const base = qc.getQueryData<DailyEntry | null>(['daily-entry', dateKey]);
      return api.put(`/daily-entries/${dateKey}`, {
        memory: base?.memory ?? '',
        learned: base?.learned ?? '',
        mood: base?.mood ?? '',
        moodNote: base?.moodNote ?? '',
        highlights: base?.highlights ?? [],
        ...patch,
      });
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ['daily-entry', dateKey] });
      const prev = qc.getQueryData<DailyEntry | null>(['daily-entry', dateKey]);
      qc.setQueryData<DailyEntry | null>(['daily-entry', dateKey], (old) => ({
        memory: old?.memory ?? '',
        learned: old?.learned ?? '',
        mood: old?.mood ?? '',
        moodNote: old?.moodNote ?? '',
        highlights: old?.highlights ?? [],
        ...old,
        ...patch,
      }));
      return { prev };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.prev !== undefined) qc.setQueryData(['daily-entry', dateKey], ctx.prev);
      toast.error('Could not save mood');
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['daily-entry', dateKey] });
      qc.invalidateQueries({ queryKey: ['daily-entries-range'] });
      qc.invalidateQueries({ queryKey: ['daily-counters', dateKey] });
    },
  });

  const save = useDebounced((patch: Partial<DailyEntry>) => mutation.mutate(patch), 200);

  return (
    <aside className="hub-rail-card hub-mood-rail" aria-label="Today’s mood">
      <div className="hub-rail-card-head">
        <span className="hub-rail-card-title">
          <Icon name="sparkles" size={14} strokeWidth={2.2} />
          Today’s mood
          <InfoTooltip content="Mood of the day — synced with Day → Reflect for this date." />
        </span>
      </div>
      <MoodPicker
        compact
        value={entry?.mood ?? ''}
        onChange={(mood) => save({ mood, ...(mood ? {} : { moodNote: '' }) })}
      />
    </aside>
  );
}
