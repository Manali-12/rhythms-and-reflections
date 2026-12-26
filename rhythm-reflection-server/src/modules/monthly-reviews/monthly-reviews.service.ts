import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { ListMonthlyReviewsDto, UpsertMonthlyReviewDto } from './dto.js';

@Injectable()
export class MonthlyReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /** All monthly reviews, optionally bounded by `from`/`to` (`YYYY-MM` strings compare lexicographically). */
  list(query: ListMonthlyReviewsDto) {
    const where: Prisma.MonthlyReviewWhereInput = { workspaceId: workspaceId() };
    if (query.from || query.to) {
      where.month = {
        ...(query.from ? { gte: query.from } : {}),
        ...(query.to ? { lte: query.to } : {}),
      };
    }
    return this.prisma.monthlyReview.findMany({ where, orderBy: { month: 'asc' } });
  }

  get(month: string) {
    return this.prisma.monthlyReview.findUnique({
      where: { workspaceId_month: { workspaceId: workspaceId(), month } },
    });
  }

  upsert(month: string, dto: UpsertMonthlyReviewDto) {
    return this.prisma.monthlyReview.upsert({
      where: { workspaceId_month: { workspaceId: workspaceId(), month } },
      create: {
        workspaceId: workspaceId(),
        month,
        focus: dto.focus ?? '',
        wins: dto.wins ?? [],
        lessons: dto.lessons ?? [],
      },
      update: {
        ...(dto.focus !== undefined ? { focus: dto.focus } : {}),
        ...(dto.wins !== undefined ? { wins: dto.wins } : {}),
        ...(dto.lessons !== undefined ? { lessons: dto.lessons } : {}),
      },
    });
  }
}
