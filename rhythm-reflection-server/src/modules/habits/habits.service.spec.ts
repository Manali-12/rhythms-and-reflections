import { describe, it, expect, vi } from 'vitest';
import { HabitsService } from './habits.service.js';

describe('HabitsService stats shape', () => {
  it('returns month, habits, logs and overall completion', async () => {
    const prisma: any = {
      habit: { findMany: vi.fn().mockResolvedValue([{ id: 'h1', name: 'Steps', type: 'NUMERIC', targetValue: 10000, unit: 'steps', sortOrder: 0, createdAt: new Date() }]) },
      habitLog: { findMany: vi.fn().mockResolvedValue([{ habitId: 'h1', logDate: new Date('2026-12-01'), valueNumeric: 10000, isDone: true }]) },
    };
    const service = new HabitsService(prisma);
    const result = await service.stats('2026-12');
    expect(result.month).toBe('2026-12');
    expect(result.daysInMonth).toBe(31);
    expect(result.habits[0].doneDays).toBe(1);
    expect(result.habits[0].completionRate).toBeCloseTo(1 / 31);
    expect(result.overallCompletionRate).toBeCloseTo(1 / 31);
    expect(result.logs).toHaveLength(1);
  });
});

describe('HabitsService numeric check-off rules', () => {
  const habit = { id: 'h1', type: 'NUMERIC', targetValue: 10000 };

  function setup(existing: { valueNumeric: number | null; isDone: boolean } | null) {
    const upsert = vi
      .fn()
      .mockImplementation(({ create, update }: any) => (existing ? { ...existing, ...update } : { ...create }));
    const prisma: any = {
      habit: { findUnique: vi.fn().mockResolvedValue(habit) },
      habitLog: { findUnique: vi.fn().mockResolvedValue(existing), upsert },
    };
    return { service: new HabitsService(prisma), upsert };
  }

  it('fills the target when checking an untouched numeric habit', async () => {
    const { service, upsert } = setup(null);
    await service.upsertLog('h1', '2026-12-05', { isDone: true });
    expect(upsert.mock.calls[0][0].create.valueNumeric).toBe(10000);
    expect(upsert.mock.calls[0][0].create.isDone).toBe(true);
  });

  it('keeps a previously logged 8000 when the habit is checked off', async () => {
    const { service, upsert } = setup({ valueNumeric: 8000, isDone: false });
    const log = await service.upsertLog('h1', '2026-12-05', { isDone: true });
    expect(upsert.mock.calls[0][0].update).toEqual({ isDone: true });
    expect(log.valueNumeric).toBe(8000);
    expect(log.isDone).toBe(true);
  });

  it('updating the number to 8000 leaves the done flag untouched', async () => {
    const { service, upsert } = setup({ valueNumeric: 10000, isDone: true });
    const log = await service.upsertLog('h1', '2026-12-05', { valueNumeric: 8000 });
    expect(upsert.mock.calls[0][0].update).toEqual({ valueNumeric: 8000 });
    expect(log.valueNumeric).toBe(8000);
    expect(log.isDone).toBe(true);
  });

  it('checking a habit that already has 12000 logged does not lower it to the target', async () => {
    const { service, upsert } = setup({ valueNumeric: 12000, isDone: false });
    await service.upsertLog('h1', '2026-12-06', { isDone: true });
    expect(upsert.mock.calls[0][0].update).toEqual({ isDone: true });
  });

  it('can clear a logged value with null', async () => {
    const { service, upsert } = setup({ valueNumeric: 8000, isDone: true });
    const log = await service.upsertLog('h1', '2026-12-05', { valueNumeric: null });
    expect(upsert.mock.calls[0][0].update).toEqual({ valueNumeric: null });
    expect(log.valueNumeric).toBeNull();
  });
});

describe('HabitsService query guards', () => {
  const prisma: any = {
    habit: { findMany: vi.fn().mockResolvedValue([]) },
    habitLog: { findMany: vi.fn().mockResolvedValue([]) },
  };
  const service = new HabitsService(prisma);

  it('rejects habit-logs without a date range instead of 500ing', () => {
    // listLogs is synchronous, so the guard throws before any promise exists
    expect(() => service.listLogs(undefined as any, undefined as any)).toThrow('from and to are required');
    expect(() => service.listLogs('2026-12-01', 'nonsense')).toThrow('from and to are required');
    // valid range reaches prisma
    expect(() => service.listLogs('2026-12-01', '2026-12-31')).not.toThrow();
    expect(prisma.habitLog.findMany).toHaveBeenCalledTimes(1);
  });

  it('rejects a malformed stats month instead of 500ing', async () => {
    await expect(service.stats(undefined as any)).rejects.toThrow('month is required');
    await expect(service.stats('dec')).rejects.toThrow('month is required');
    await expect(service.stats('2026-12')).resolves.toMatchObject({ month: '2026-12', daysInMonth: 31 });
  });
});
