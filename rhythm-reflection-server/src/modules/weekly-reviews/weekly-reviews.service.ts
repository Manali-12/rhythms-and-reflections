import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { UpsertWeeklyReviewDto } from './dto.js';

@Injectable()
export class WeeklyReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  list(query: { from?: string; to?: string }) {
    return this.prisma.weeklyReview.findMany({
      where: {
        workspaceId: workspaceId(),
        ...(query.from || query.to
          ? {
              weekStart: {
                ...(query.from ? { gte: this.toDate(query.from) } : {}),
                ...(query.to ? { lte: this.toDate(query.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { weekStart: 'asc' },
    });
  }

  get(weekStart: string) {
    return this.prisma.weeklyReview.findUnique({
      where: { workspaceId_weekStart: { workspaceId: workspaceId(), weekStart: this.toDate(weekStart) } },
    });
  }

  upsert(weekStart: string, dto: UpsertWeeklyReviewDto) {
    const week = this.toDate(weekStart);
    return this.prisma.weeklyReview.upsert({
      where: { workspaceId_weekStart: { workspaceId: workspaceId(), weekStart: week } },
      create: {
        workspaceId: workspaceId(),
        weekStart: week,
        focus: dto.focus ?? '',
        wins: dto.wins ?? '',
        lessons: dto.lessons ?? '',
      },
      update: {
        ...(dto.focus !== undefined ? { focus: dto.focus } : {}),
        ...(dto.wins !== undefined ? { wins: dto.wins } : {}),
        ...(dto.lessons !== undefined ? { lessons: dto.lessons } : {}),
      },
    });
  }
}
