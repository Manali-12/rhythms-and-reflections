import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { UpsertYearlyReviewDto } from './dto.js';

const QUARTER_COUNT = 4;

@Injectable()
export class YearlyReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  get(year: string) {
    return this.prisma.yearlyReview.findUnique({
      where: { workspaceId_year: { workspaceId: workspaceId(), year } },
    });
  }

  upsert(year: string, dto: UpsertYearlyReviewDto) {
    return this.prisma.yearlyReview.upsert({
      where: { workspaceId_year: { workspaceId: workspaceId(), year } },
      create: {
        workspaceId: workspaceId(),
        year,
        theme: dto.theme ?? '',
        topGoal: dto.topGoal ?? '',
        quarters: this.normalizeQuarters(dto.quarters),
        wins: dto.wins ?? [],
        lessons: dto.lessons ?? [],
      },
      update: {
        ...(dto.theme !== undefined ? { theme: dto.theme } : {}),
        ...(dto.topGoal !== undefined ? { topGoal: dto.topGoal } : {}),
        ...(dto.quarters !== undefined ? { quarters: this.normalizeQuarters(dto.quarters) } : {}),
        ...(dto.wins !== undefined ? { wins: dto.wins } : {}),
        ...(dto.lessons !== undefined ? { lessons: dto.lessons } : {}),
      },
    });
  }

  /** Keep quarters as exactly four strings (Q1..Q4), whatever the client sends. */
  private normalizeQuarters(value?: string[]): Prisma.InputJsonValue {
    const quarters = Array.isArray(value) ? value.slice(0, QUARTER_COUNT).map((q) => String(q ?? '')) : [];
    while (quarters.length < QUARTER_COUNT) quarters.push('');
    return quarters;
  }
}
