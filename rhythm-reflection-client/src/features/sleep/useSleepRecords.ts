import { useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { useSaveSetting, useSettings, type SleepRecord } from '../../api/settings';
import { getSleepRecord, normalizeSleep, upsertSleepRecord } from './sleepStore';

/** Shared sleep store — tile line and timeline both read/write through this. */
export function useSleepRecords() {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const data = useMemo(() => normalizeSleep(settings?.sleepRecords), [settings?.sleepRecords]);

  const persist = useCallback(
    (next: ReturnType<typeof normalizeSleep>, msg?: string) => {
      save.mutate(
        { key: 'sleepRecords', value: next },
        {
          onSuccess: () => msg && toast.success(msg),
          onError: () => toast.error('Could not save sleep'),
        },
      );
    },
    [save],
  );

  const get = useCallback((dateKey: string) => getSleepRecord(data, dateKey), [data]);

  const setRecord = useCallback(
    (dateKey: string, record: SleepRecord | null, msg?: string) => {
      persist(upsertSleepRecord(data, record, dateKey), msg);
    },
    [data, persist],
  );

  return { data, get, setRecord, persist };
}
