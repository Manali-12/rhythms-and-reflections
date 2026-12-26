import { Injectable } from '@nestjs/common';
import { GoalStatus, Horizon, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { CreateGoalDto, ListGoalsDto, UpdateGoalDto } from './dto.js';

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  list(query: ListGoalsDto) {
    const where: Prisma.GoalWhereInput = { workspaceId: workspaceId() };
    if (query.horizon) where.horizon = query.horizon;
    if (query.periodStart) where.periodStart = this.toDate(query.periodStart);
    if (query.from || query.to) {
      where.periodStart = {
        ...(query.from ? { gte: this.toDate(query.from) } : {}),
        ...(query.to ? { lte: this.toDate(query.to) } : {}),
      };
    }
    return this.prisma.goal.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async create(dto: CreateGoalDto) {
    const horizon = dto.horizon ?? Horizon.WEEK;
    const periodStart = this.toDate(dto.periodStart);
    const periodEnd = dto.periodEnd ? this.toDate(dto.periodEnd) : periodStart;
    const last = await this.prisma.goal.findFirst({
      where: { workspaceId: workspaceId(), horizon, periodStart },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    return this.prisma.goal.create({
      data: {
        workspaceId: workspaceId(),
        title: dto.title.trim(),
        horizon,
        periodStart,
        periodEnd,
        notes: dto.notes ?? '',
        status: dto.status ?? GoalStatus.PLANNED,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  }

  update(id: string, dto: UpdateGoalDto) {
    const data: Prisma.GoalUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.periodStart !== undefined) data.periodStart = this.toDate(dto.periodStart);
    if (dto.periodEnd !== undefined) data.periodEnd = this.toDate(dto.periodEnd);
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    return this.prisma.goal.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.goal.delete({ where: { id } });
  }

  async reorder(ids: string[]) {
    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.goal.update({ where: { id }, data: { sortOrder: index } })),
    );
    return { ok: true };
  }
}
