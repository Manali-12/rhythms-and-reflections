import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getDriveStatus,
  runBackupCheck,
  scheduleBackupCheck,
  subscribeDriveStatus,
} from '../api/gdrive';

/** Live Google Drive backup status (connected / saving / saved / needs-reconnect…). */
export function useDriveStatus() {
  return useSyncExternalStore(subscribeDriveStatus, getDriveStatus, getDriveStatus);
}

/**
 * Fully automatic backup — mounted once in the app Layout.
 *
 * Triggers a dirty-check (export → hash → upload only when changed):
 *  - ~15s after ANY successful mutation (debounced, so typing bursts = one save)
 *  - every 60s as a backstop (catches writes that bypass mutations, e.g. the
 *    700ms-debounced RichTextarea PUTs)
 *  - shortly after the tab regains focus
 *  - once on mount (catches changes made while the app was closed)
 *
 * No-op unless connected to Google Drive.
 */
export function useDriveAutoBackup() {
  const qc = useQueryClient();

  useEffect(() => {
    const unsubscribe = qc.getMutationCache().subscribe((event) => {
      if (event?.type === 'updated' && event.action?.type === 'success') {
        scheduleBackupCheck(15_000);
      }
    });
    const interval = window.setInterval(() => void runBackupCheck(), 60_000);
    const onFocus = () => scheduleBackupCheck(3_000);
    window.addEventListener('focus', onFocus);
    void runBackupCheck();

    return () => {
      unsubscribe();
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [qc]);
}
