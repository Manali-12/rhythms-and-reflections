import { BadRequestException, Injectable } from '@nestjs/common';
import { Horizon, Prisma, TaskStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { CarryOverTasksDto, CreateTaskDto, SetDayPriorityDto, UpdateTaskDto } from './dto.js';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  async day(date: string) {
    const day = this.toDate(date);
    const [tasks, carryOver] = await Promise.all([
      this.prisma.task.findMany({
        where: { workspaceId: workspaceId(), horizon: Horizon.DAY, periodStart: day },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.task.findMany({
        where: {
          workspaceId: workspaceId(),
          horizon: Horizon.DAY,
          periodStart: { lt: day },
          status: { in: [TaskStatus.PLANNED, TaskStatus.PENDING] },
        },
        orderBy: [{ periodStart: 'desc' }, { sortOrder: 'asc' }],
        take: 100,
      }),
    ]);
    return { date, tasks, carryOver };
  }

  async create(dto: CreateTaskDto) {
    const horizon = dto.horizon ?? Horizon.DAY;
    const periodStart = this.toDate(dto.periodStart);
    const last = await this.prisma.task.findFirst({
      where: { workspaceId: workspaceId(), horizon, periodStart },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    return this.prisma.task.create({
      data: {
        workspaceId: workspaceId(),
        title: dto.title.trim(),
        horizon,
        periodStart,
        dueDate: dto.dueDate ? this.toDate(dto.dueDate) : periodStart,
        notes: dto.notes ?? '',
        status: dto.status ?? TaskStatus.PLANNED,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  }

  /** All day-level tasks (including priorities) planned inside an inclusive date range — powers the Month calendar. */
  async list(from: string, to: string) {
    if (!from || !to) throw new BadRequestException('from and to are required');
    return this.prisma.task.findMany({
      where: {
        workspaceId: workspaceId(),
        horizon: Horizon.DAY,
        periodStart: { gte: this.toDate(from), lte: this.toDate(to) },
      },
      orderBy: [{ periodStart: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async update(id: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findUnique({ where: { id }, select: { periodStart: true, isPriority: true } });
    const data: Prisma.TaskUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.periodStart !== undefined) data.periodStart = this.toDate(dto.periodStart);
    if (dto.dueDate !== undefined) data.dueDate = this.toDate(dto.dueDate);
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    if (dto.isPriority !== undefined) data.isPriority = dto.isPriority;

    // A day has a single priority: promoting one task clears the flag on its siblings.
    if (dto.isPriority === true && existing && !existing.isPriority) {
      const day = dto.periodStart !== undefined ? this.toDate(dto.periodStart) : existing.periodStart;
      await this.prisma.task.updateMany({
        where: { workspaceId: workspaceId(), horizon: Horizon.DAY, periodStart: day, id: { not: id }, isPriority: true },
        data: { isPriority: false },
      });
    }
    return this.prisma.task.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.task.delete({ where: { id } });
  }

  async reorder(ids: string[]) {
    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.task.update({ where: { id }, data: { sortOrder: index } })),
    );
    return { ok: true };
  }

  /** Priority tasks planned from the Week page for a range of days. */
  async priorities(from: string, to: string) {
    if (!from || !to) throw new BadRequestException('from and to are required');
    return this.prisma.task.findMany({
      where: {
        workspaceId: workspaceId(),
        horizon: Horizon.DAY,
        isPriority: true,
        periodStart: { gte: this.toDate(from), lte: this.toDate(to) },
      },
      orderBy: [{ periodStart: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Sets (or clears, when title is empty) the single default priority task for a day.
   * The task lives in that day's normal to-do list and sits at the top by default.
   */
  async setPriority(dto: SetDayPriorityDto) {
    const day = this.toDate(dto.date);
    const title = dto.title.trim();
    const existing = await this.prisma.task.findFirst({
      where: { workspaceId: workspaceId(), horizon: Horizon.DAY, periodStart: day, isPriority: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    if (!title) {
      if (existing) await this.prisma.task.delete({ where: { id: existing.id } });
      return { ok: true, task: null };
    }

    if (existing) {
      return this.prisma.task.update({ where: { id: existing.id }, data: { title } });
    }

    const first = await this.prisma.task.findFirst({
      where: { workspaceId: workspaceId(), horizon: Horizon.DAY, periodStart: day },
      orderBy: { sortOrder: 'asc' },
      select: { sortOrder: true },
    });

    return this.prisma.task.create({
      data: {
        workspaceId: workspaceId(),
        title,
        horizon: Horizon.DAY,
        periodStart: day,
        dueDate: day,
        isPriority: true,
        status: TaskStatus.PLANNED,
        sortOrder: (first?.sortOrder ?? 0) - 1,
      },
    });
  }

  async carryOver(dto: CarryOverTasksDto) {
    const target = this.toDate(dto.targetDate);
    const last = await this.prisma.task.findFirst({
      where: { workspaceId: workspaceId(), horizon: Horizon.DAY, periodStart: target },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    let order = (last?.sortOrder ?? -1) + 1;
    const sorted = [...dto.ids];
    await this.prisma.$transaction(
      sorted.map((id) =>
        this.prisma.task.update({
          where: { id },
          data: { periodStart: target, dueDate: target, sortOrder: order++, isPriority: false },
        }),
      ),
    );
    return { ok: true, moved: sorted.length };
  }
}
