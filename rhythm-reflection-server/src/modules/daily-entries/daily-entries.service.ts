import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { syncCountersToHabits } from '../habits/widget-sync.js';
import { UpsertDailyEntryDto } from './dto.js';

@Injectable()
export class DailyEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  private toDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
  }

  async getByDate(date: string) {
    const entryDate = this.toDate(date);
    return this.prisma.dailyEntry.findUnique({
      where: { workspaceId_entryDate: { workspaceId: workspaceId(), entryDate } },
    });
  }

  async upsert(date: string, dto: UpsertDailyEntryDto) {
    const entryDate = this.toDate(date);
    return this.prisma.dailyEntry.upsert({
      where: { workspaceId_entryDate: { workspaceId: workspaceId(), entryDate } },
      create: {
        workspaceId: workspaceId(),
        entryDate,
        memory: dto.memory ?? '',
        learned: dto.learned ?? '',
        mood: dto.mood ?? null,
        moodNote: dto.moodNote ?? null,
        highlights: dto.highlights ?? [],
        counters: dto.counters ?? {},
        photo: dto.photo ?? null,
        photoCaption: dto.photoCaption ?? null,
        photoEmoji: dto.photoEmoji ?? null,
        photoFeeling: dto.photoFeeling ?? null,
      },
      update: {
        ...(dto.memory !== undefined ? { memory: dto.memory } : {}),
        ...(dto.learned !== undefined ? { learned: dto.learned } : {}),
        ...(dto.mood !== undefined ? { mood: dto.mood } : {}),
        ...(dto.moodNote !== undefined ? { moodNote: dto.moodNote } : {}),
        ...(dto.highlights !== undefined ? { highlights: dto.highlights } : {}),
        ...(dto.counters !== undefined ? { counters: dto.counters } : {}),
        ...(dto.photo !== undefined ? { photo: dto.photo } : {}),
        ...(dto.photoCaption !== undefined ? { photoCaption: dto.photoCaption } : {}),
        ...(dto.photoEmoji !== undefined ? { photoEmoji: dto.photoEmoji } : {}),
        ...(dto.photoFeeling !== undefined ? { photoFeeling: dto.photoFeeling } : {}),
      },
    });
  }

  /**
   * Merge widget counters for the day (`{water: 3}` sets only `water`).
   * Uses a SQL `jsonb ||` merge so concurrent clicks never clobber each other,
   * and creates the day's row if it doesn't exist yet.
   */
  async mergeCounters(date: string, patch: Record<string, number>) {
    const entryDate = this.toDate(date);
    const ws = workspaceId();
    // keep only finite, non-negative numbers — clients send raw JSON
    const clean: Record<string, number> = {};
    for (const [key, value] of Object.entries(patch)) {
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && key.length <= 40) {
        clean[key] = Math.round(value);
      }
    }
    // Prisma's upsert is find-then-create, so two concurrent clicks on a day
    // that has no row yet can both try to INSERT — the loser gets P2002. The
    // winner's row is already committed by then, so the merge below finds it.
    try {
      await this.prisma.dailyEntry.upsert({
        where: { workspaceId_entryDate: { workspaceId: ws, entryDate } },
        create: { workspaceId: ws, entryDate },
        update: {},
      });
    } catch (e) {
      if ((e as { code?: string })?.code !== 'P2002') throw e;
    }
    await this.prisma.$executeRaw`
      UPDATE "daily_entries"
      SET "counters" = COALESCE("counters", '{}'::jsonb) || ${JSON.stringify(clean)}::jsonb,
          "updated_at" = NOW()
      WHERE "workspace_id" = ${ws} AND "entry_date" = ${date}::date
    `;
    // 🔗 widget → linked habit logs (same number, unit-converted for study)
    await syncCountersToHabits(this.prisma, ws, date, clean);
    return this.getByDate(date);
  }

  async listRange(from: string, to: string) {
    return this.prisma.dailyEntry.findMany({
      where: {
        workspaceId: workspaceId(),
        entryDate: { gte: this.toDate(from), lte: this.toDate(to) },
      },
      orderBy: { entryDate: 'asc' },
      // 📸 photo is heavy base64 — excluded here; the Gallery uses listPhotos().
      select: {
        id: true,
        workspaceId: true,
        entryDate: true,
        memory: true,
        learned: true,
        mood: true,
        moodNote: true,
        highlights: true,
        counters: true,
        photoCaption: true,
        photoEmoji: true,
        photoFeeling: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /** 📸 Days that have a photo of the day in a range (powers the Gallery page). */
  async listPhotos(from: string, to: string) {
    return this.prisma.dailyEntry.findMany({
      where: {
        workspaceId: workspaceId(),
        entryDate: { gte: this.toDate(from), lte: this.toDate(to) },
        photo: { not: null },
      },
      orderBy: { entryDate: 'desc' },
      select: { entryDate: true, photo: true, photoCaption: true, photoEmoji: true, photoFeeling: true },
    });
  }
}
