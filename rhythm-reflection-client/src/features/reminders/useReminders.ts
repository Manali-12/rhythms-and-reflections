import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { toISODate } from '../../api/dates';
import { useSettings } from '../../api/settings';
import type { DayResponse, TimeBlock } from '../hub/types';
import { deliverReminder, evaluateReminders, normalizeReminders } from './reminders';

/** Polls once a minute for block leads, to-do digests, and custom reminders. */
export function useReminders() {
  const { data: settings } = useSettings();
  const today = toISODate(new Date());

  const { data: dayData } = useQuery<DayResponse>({
    queryKey: ['day-tasks', today],
    queryFn: () => api.get(`/tasks/day/${today}`),
    refetchInterval: 60_000,
  });
  const { data: blocks = [] } = useQuery<TimeBlock[]>({
    queryKey: ['time-blocks-range', today],
    queryFn: () => api.get(`/time-blocks?from=${today}&to=${today}`),
    refetchInterval: 60_000,
  });

  const lastTick = useRef(0);
  const remindersRaw = settings?.reminders;
  const taskList = dayData?.tasks;

  useEffect(() => {
    const cfg = normalizeReminders(remindersRaw);
    const tasks = taskList ?? [];
    const tick = () => {
      const now = new Date();
      const minuteKey = now.getHours() * 60 + now.getMinutes();
      if (minuteKey === lastTick.current) return;
      lastTick.current = minuteKey;

      const events = evaluateReminders({
        now,
        today: toISODate(now),
        cfg,
        tasks,
        blocks,
      });
      const preferNative =
        cfg.notifyPermission === 'granted' ||
        (typeof Notification !== 'undefined' && Notification.permission === 'granted');
      for (const ev of events) {
        deliverReminder(ev, preferNative, (msg) => toast.message(msg));
      }
    };

    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, [remindersRaw, taskList, blocks]);
}
