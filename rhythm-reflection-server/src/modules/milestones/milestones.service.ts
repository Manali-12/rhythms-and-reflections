import { Injectable } from '@nestjs/common';
import { Horizon, MilestoneStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { CreateMilestoneDto, ListMilestonesDto, UpdateMilestoneDto } from './dto.js';

@Injectable()
export class MilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  list(query: ListMilestonesDto) {
    const where: Prisma.MilestoneWhereInput = { workspaceId: workspaceId() };
    if (query.horizon) where.horizon = query.horizon;
    if (query.periodDate) where.periodDate = this.toDate(query.periodDate);
    if (query.from || query.to) {
      where.periodDate = {
        ...(query.from ? { gte: this.toDate(query.from) } : {}),
        ...(query.to ? { lte: this.toDate(query.to) } : {}),
      };
    }
    return this.prisma.milestone.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async create(dto: CreateMilestoneDto) {
    const horizon = dto.horizon ?? Horizon.MONTH;
    const periodDate = dto.periodDate ? this.toDate(dto.periodDate) : null;
    const last = await this.prisma.milestone.findFirst({
      where: { workspaceId: workspaceId(), horizon, periodDate },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    return this.prisma.milestone.create({
      data: {
        workspaceId: workspaceId(),
        title: dto.title.trim(),
        horizon,
        periodDate,
        category: dto.category ?? 'personal',
        color: dto.color ? dto.color : null,
        targetValue: dto.targetValue ?? null,
        progressValue: dto.progressValue ?? null,
        unit: dto.unit ?? null,
        status: dto.status ?? MilestoneStatus.PLANNED,
        notes: dto.notes ?? '',
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  }

  update(id: string, dto: UpdateMilestoneDto) {
    const data: Prisma.MilestoneUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.category !== undefined) data.category = dto.category;
    // Empty string clears the colour.
    if (dto.color !== undefined) data.color = dto.color ? dto.color : null;
    if (dto.targetValue !== undefined) data.targetValue = dto.targetValue;
    if (dto.progressValue !== undefined) data.progressValue = dto.progressValue;
    if (dto.unit !== undefined) data.unit = dto.unit;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.periodDate !== undefined) data.periodDate = this.toDate(dto.periodDate);
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    return this.prisma.milestone.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.milestone.delete({ where: { id } });
  }

  async reorder(ids: string[]) {
    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.milestone.update({ where: { id }, data: { sortOrder: index } })),
    );
    return { ok: true };
  }
}
