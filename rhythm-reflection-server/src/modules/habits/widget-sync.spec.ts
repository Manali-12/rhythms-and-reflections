import { describe, it, expect, vi } from 'vitest';
import { syncCountersToHabits, syncHabitLogToCounter, toHabitValue, toWidgetValue } from './widget-sync.js';

describe('widget ↔ habit unit conversion', () => {
  it('converts study minutes ↔ hours', () => {
    expect(toHabitValue('study', 120)).toBe(2);
    expect(toHabitValue('study', 15)).toBe(0.25);
    expect(toWidgetValue('study', 2)).toBe(120);
    expect(toWidgetValue('study', 0.25)).toBe(15);
  });

  it('copies every other widget value unchanged', () => {
    expect(toHabitValue('water', 5)).toBe(5);
    expect(toHabitValue('steps', 11000)).toBe(11000);
    expect(toWidgetValue('jobs', 10)).toBe(10);
    expect(toWidgetValue('meds', 3)).toBe(3);
  });
});

describe('syncCountersToHabits (widget → habit)', () => {
  function setup(habits: any[]) {
    return {
      habit: { findMany: vi.fn().mockResolvedValue(habits) },
      habitLog: { upsert: vi.fn().mockResolvedValue({}) },
      dailyEntry: { upsert: vi.fn() },
      $executeRaw: vi.fn(),
    } as any;
  }

  it('ignores patches with no widget keys or no linked habits', async () => {
    const prisma = setup([]);
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { customThing: 3 });
    expect(prisma.habit.findMany).not.toHaveBeenCalled();
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { water: 3 });
    expect(prisma.habit.findMany).toHaveBeenCalled();
    expect(prisma.habitLog.upsert).not.toHaveBeenCalled(); // none linked
  });

  it('copies a numeric value and ticks when the target is reached', async () => {
    const prisma = setup([{ id: 'h1', counterKey: 'steps', type: 'NUMERIC', targetValue: 10000 }]);
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { steps: 10000 });
    expect(prisma.habitLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ valueNumeric: 10000, isDone: true }),
        update: expect.objectContaining({ valueNumeric: 10000, isDone: true }),
      }),
    );
  });

  it('never unticks a checked day when the widget is below target', async () => {
    const prisma = setup([{ id: 'h1', counterKey: 'steps', type: 'NUMERIC', targetValue: 10000 }]);
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { steps: 8000 });
    expect(prisma.habitLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { valueNumeric: 8000 } }), // no isDone:false
    );
  });

  it('converts study minutes into habit hours', async () => {
    const prisma = setup([{ id: 'h1', counterKey: 'study', type: 'NUMERIC', targetValue: 2 }]);
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { study: 120 });
    expect(prisma.habitLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: expect.objectContaining({ valueNumeric: 2, isDone: true }) }),
    );
  });

  it('maps a checkbox habit to tick/untick by zero', async () => {
    const prisma = setup([{ id: 'h1', counterKey: 'meds', type: 'CHECKBOX', targetValue: null }]);
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { meds: 2 });
    expect(prisma.habitLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: expect.objectContaining({ valueNumeric: null, isDone: true }) }),
    );
    await syncCountersToHabits(prisma, 'ws1', '2026-12-23', { meds: 0 });
    expect(prisma.habitLog.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({ update: { valueNumeric: null, isDone: false } }),
    );
  });
});

describe('syncHabitLogToCounter (habit → widget)', () => {
  function setup() {
    return {
      habit: { findMany: vi.fn() },
      habitLog: { upsert: vi.fn() },
      dailyEntry: { upsert: vi.fn().mockResolvedValue({}) },
      $executeRaw: vi.fn().mockResolvedValue(1),
    } as any;
  }

  it('does nothing for an unlinked habit', async () => {
    const prisma = setup();
    await syncHabitLogToCounter(prisma, 'ws1', '2026-12-23', { id: 'h1', counterKey: null, type: 'NUMERIC', targetValue: 5 }, { valueNumeric: 5, isDone: true });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('writes the logged number into the counter (converted for study)', async () => {
    const prisma = setup();
    await syncHabitLogToCounter(prisma, 'ws1', '2026-12-23', { id: 'h1', counterKey: 'study', type: 'NUMERIC', targetValue: 2 }, { valueNumeric: 2, isDone: true });
    expect(prisma.dailyEntry.upsert).toHaveBeenCalled();
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    // second argument of the tagged template carries the JSON patch
    expect(prisma.$executeRaw.mock.calls[0][1]).toContain('"study":120');
  });

  it('counts a value-less tick as the habit target', async () => {
    const prisma = setup();
    await syncHabitLogToCounter(prisma, 'ws1', '2026-12-23', { id: 'h1', counterKey: 'steps', type: 'NUMERIC', targetValue: 10000 }, { valueNumeric: null, isDone: true });
    expect(prisma.$executeRaw.mock.calls[0][1]).toContain('"steps":10000');
  });

  it('an untick with no number clears the counter to 0', async () => {
    const prisma = setup();
    await syncHabitLogToCounter(prisma, 'ws1', '2026-12-23', { id: 'h1', counterKey: 'water', type: 'CHECKBOX', targetValue: null }, { valueNumeric: null, isDone: false });
    expect(prisma.$executeRaw.mock.calls[0][1]).toContain('"water":0');
  });
});
