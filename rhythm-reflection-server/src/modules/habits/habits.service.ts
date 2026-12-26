import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { CreateHabitDto, UpdateHabitDto, UpsertHabitLogDto } from './dto.js';
import { syncHabitLogToCounter } from './widget-sync.js';

@Injectable()
export class HabitsService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  list() {
    return this.prisma.habit.findMany({
      where: { workspaceId: workspaceId() },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * A widget can only be linked to ONE habit per workspace — when a habit
   * claims a `counterKey`, any other habit holding it is unlinked (null).
   */
  private async claimCounterKey(counterKey: string | null | undefined, exceptId?: string) {
    const key = counterKey || null;
    if (!key) return;
    await this.prisma.habit.updateMany({
      where: {
        workspaceId: workspaceId(),
        counterKey: key,
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      data: { counterKey: null },
    });
  }

  async create(dto: CreateHabitDto) {
    await this.claimCounterKey(dto.counterKey);
    return this.prisma.habit.create({
      data: {
        workspaceId: workspaceId(),
        name: dto.name,
        type: dto.type,
        targetValue: dto.targetValue ?? null,
        unit: dto.unit ?? null,
        scheduleDays: dto.scheduleDays ?? [0, 1, 2, 3, 4, 5, 6],
        color: dto.color ?? null,
        counterKey: dto.counterKey || null,
      },
    });
  }

  async update(id: string, dto: UpdateHabitDto) {
    if (dto.counterKey !== undefined) await this.claimCounterKey(dto.counterKey, id);
    return this.prisma.habit.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.counterKey !== undefined ? { counterKey: dto.counterKey || null } : {}),
      } as any,
    });
  }

  remove(id: string) {
    return this.prisma.habit.delete({ where: { id } });
  }

  listLogs(from: string, to: string) {
    if (!this.isISODate(from) || !this.isISODate(to)) {
      throw new BadRequestException('from and to are required as YYYY-MM-DD dates');
    }
    return this.prisma.habitLog.findMany({
      where: {
        habit: { workspaceId: workspaceId() },
        logDate: { gte: this.toDate(from), lte: this.toDate(to) },
      },
      orderBy: [{ logDate: 'asc' }],
    });
  }

  /** `YYYY-MM-DD` only — guards `new Date()` from producing an Invalid Date (which Prisma rejects with a 500). */
  private isISODate(value?: string): value is string {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(this.toDate(value).getTime());
  }

  async upsertLog(habitId: string, date: string, dto: UpsertHabitLogDto) {
    const logDate = this.toDate(date);
    const [habit, existing] = await Promise.all([
      this.prisma.habit.findUnique({ where: { id: habitId } }),
      this.prisma.habitLog.findUnique({ where: { habitId_logDate: { habitId, logDate } } }),
    ]);

    // Checking a numeric habit fills in its target only when nothing has been logged yet.
    // If a value already exists (e.g. 8000 of a 10000 target), keep it: the user can decide
    // that 8000 is enough, check the habit off, and have the number stay as logged.
    let valueNumeric = dto.valueNumeric;
    if (
      dto.isDone === true &&
      valueNumeric === undefined &&
      habit?.type === 'NUMERIC' &&
      habit.targetValue != null &&
      existing?.valueNumeric == null
    ) {
      valueNumeric = habit.targetValue;
    }

    const log = await this.prisma.habitLog.upsert({
      where: { habitId_logDate: { habitId, logDate } },
      create: {
        habitId,
        logDate,
        valueNumeric: valueNumeric ?? null,
        isDone: dto.isDone ?? false,
        note: dto.note ?? null,
      },
      update: {
        ...(valueNumeric !== undefined ? { valueNumeric } : {}),
        ...(dto.isDone !== undefined ? { isDone: dto.isDone } : {}),
        ...(dto.note !== undefined ? { note: dto.note } : {}),
      },
    });

    // 🔗 linked habit → dashboard widget (direct write, no HTTP loop)
    if (habit?.counterKey) {
      await syncHabitLogToCounter(this.prisma, workspaceId(), date, habit, log);
    }
    return log;
  }

  async stats(month: string) {
    // month: YYYY-MM
    if (!/^\d{4}-\d{2}$/.test(month ?? '')) {
      throw new BadRequestException('month is required as YYYY-MM');
    }
    const [y, m] = month.split('-').map(Number);
    const from = new Date(Date.UTC(y, m - 1, 1));
    const to = new Date(Date.UTC(y, m, 0));
    const habits = await this.prisma.habit.findMany({
      where: { workspaceId: workspaceId(), isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const logs = await this.prisma.habitLog.findMany({
      where: { habitId: { in: habits.map((h) => h.id) }, logDate: { gte: from, lte: to } },
    });

    const byHabit: Record<string, { doneDays: number; totalValue: number; logs: any[] }> = {};
    for (const h of habits) byHabit[h.id] = { doneDays: 0, totalValue: 0, logs: [] };
    for (const log of logs) {
      const b = byHabit[log.habitId];
      if (!b) continue;
      b.logs.push(log);
      if (log.isDone) b.doneDays += 1;
      if (typeof log.valueNumeric === 'number') b.totalValue += log.valueNumeric;
    }

    const daysInMonth = to.getUTCDate();
    const totalPossible = habits.length * daysInMonth;
    const totalDone = Object.values(byHabit).reduce((a, b) => a + b.doneDays, 0);

    return {
      month,
      daysInMonth,
      habits: habits.map((h) => {
        const b = byHabit[h.id];
        const completionRate = daysInMonth ? b.doneDays / daysInMonth : 0;
        return {
          habitId: h.id,
          name: h.name,
          type: h.type,
          targetValue: h.targetValue,
          unit: h.unit,
          doneDays: b.doneDays,
          completionRate,
          totalValue: b.totalValue,
        };
      }),
      overallCompletionRate: totalPossible ? totalDone / totalPossible : 0,
      logs,
    };
  }
}
