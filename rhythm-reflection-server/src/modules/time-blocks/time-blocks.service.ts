import { Injectable } from '@nestjs/common';
import { Prisma, TimeBlockKind } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { CreateTimeBlockDto, UpdateTimeBlockDto } from './dto.js';

@Injectable()
export class TimeBlocksService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  /** Single day (`date`) or an inclusive range (`from`/`to`) of days. */
  list(date?: string, from?: string, to?: string) {
    const entryDate =
      from || to
        ? { ...(from ? { gte: this.toDate(from) } : {}), ...(to ? { lte: this.toDate(to) } : {}) }
        : this.toDate(date!);
    return this.prisma.timeBlock.findMany({
      where: { workspaceId: workspaceId(), entryDate },
      orderBy: [{ entryDate: 'asc' }, { startTime: 'asc' }, { createdAt: 'asc' }],
    });
  }

  create(dto: CreateTimeBlockDto) {
    return this.prisma.timeBlock.create({
      data: {
        workspaceId: workspaceId(),
        entryDate: this.toDate(dto.date),
        kind: dto.kind,
        startTime: dto.startTime,
        endTime: dto.endTime ?? null,
        title: dto.title.trim(),
        category: dto.category ?? 'PRODUCTIVE',
        notes: dto.notes ?? '',
      },
    });
  }

  update(id: string, dto: UpdateTimeBlockDto) {
    const data: Prisma.TimeBlockUpdateInput = {};
    if (dto.date !== undefined) data.entryDate = this.toDate(dto.date);
    if (dto.kind !== undefined) data.kind = dto.kind;
    if (dto.startTime !== undefined) data.startTime = dto.startTime;
    if (dto.endTime !== undefined) data.endTime = dto.endTime;
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.notes !== undefined) data.notes = dto.notes;
    return this.prisma.timeBlock.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.timeBlock.delete({ where: { id } });
  }

  async move(id: string, kind: TimeBlockKind) {
    return this.prisma.timeBlock.update({ where: { id }, data: { kind } });
  }
}
