import { BadRequestException, Body, Controller, Get, Module, Post } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';

/**
 * Collections that every schemaVersion-1 backup must carry as arrays.
 * `blocks` is optional (it was added to the export after v0.1; old exports lack it).
 */
const REQUIRED_COLLECTIONS = [
  'pages',
  'dailyEntries',
  'goals',
  'tasks',
  'habits',
  'habitLogs',
  'books',
  'assets',
  'milestones',
  'timeBlocks',
  'weeklyReviews',
  'monthlyReviews',
  'yearlyReviews',
  'settings',
] as const;

/**
 * Order rows so parents are inserted before their children
 * (self-references: `pages.parentId`, `goals.parentGoalId`, `blocks.parentBlockId`).
 * Cycles are impossible to honour and are broken by the `seen` guard.
 */
function orderHierarchical<T extends { id: string }>(rows: T[], parentIdOf: (row: T) => string | null | undefined): T[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const seen = new Set<string>();
  const out: T[] = [];
  const visit = (row: T) => {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    const parentId = parentIdOf(row);
    const parent = parentId ? byId.get(parentId) : undefined;
    if (parent) visit(parent);
    out.push(row);
  };
  rows.forEach(visit);
  return out;
}

@Controller('backup')
class BackupController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('export')
  async export() {
    const where = { workspaceId: workspaceId() } as const;
    const [workspace, pages, blocks, dailyEntries, goals, tasks, habits, habitLogs, books, assets, milestones, timeBlocks, weeklyReviews, monthlyReviews, yearlyReviews, settings, libraries, libraryEntries] = await Promise.all([
      this.prisma.workspace.findUnique({ where: { id: workspaceId() } }),
      this.prisma.page.findMany({ where }),
      this.prisma.block.findMany({ where: { page: { workspaceId: workspaceId() } } }),
      this.prisma.dailyEntry.findMany({ where }),
      this.prisma.goal.findMany({ where }),
      this.prisma.task.findMany({ where }),
      this.prisma.habit.findMany({ where }),
      this.prisma.habitLog.findMany({ where: { habit: { workspaceId: workspaceId() } } }),
      this.prisma.book.findMany({ where }),
      this.prisma.asset.findMany({ where }),
      this.prisma.milestone.findMany({ where }),
      this.prisma.timeBlock.findMany({ where }),
      this.prisma.weeklyReview.findMany({ where }),
      this.prisma.monthlyReview.findMany({ where }),
      this.prisma.yearlyReview.findMany({ where }),
      this.prisma.setting.findMany({ where }),
      this.prisma.library.findMany({ where }),
      this.prisma.libraryEntry.findMany({ where }),
    ]);

    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      warning: 'Images are excluded from JSON backup in v0.1; uploaded files are not included (asset metadata is).',
      // assets are exported in full (metadata only — the files themselves are never uploaded)
      data: { workspace, pages, blocks, dailyEntries, goals, tasks, habits, habitLogs, books, assets, milestones, timeBlocks, weeklyReviews, monthlyReviews, yearlyReviews, settings, libraries, libraryEntries },
    };
  }

  /**
   * Full restore: validates the payload, then replaces ALL workspace data in one
   * transaction (children deleted first, parents inserted first, self-references
   * topologically ordered). Called by the Google Drive fetch/restore flow and the
   * local JSON restore.
   */
  @Post('import')
  async import(@Body() body: any) {
    if (!body || body.schemaVersion !== 1 || !body.data || typeof body.data !== 'object') {
      throw new BadRequestException('Invalid backup payload: expected schemaVersion 1 and data');
    }
    const data = body.data;
    for (const key of REQUIRED_COLLECTIONS) {
      if (!Array.isArray(data[key])) {
        throw new BadRequestException(`Invalid backup payload: data.${key} must be an array`);
      }
    }
    for (const key of [...REQUIRED_COLLECTIONS, 'blocks', 'libraries', 'libraryEntries']) {
      const rows = data[key];
      if (Array.isArray(rows) && rows.some((row: unknown) => row === null || typeof row !== 'object')) {
        throw new BadRequestException(`Invalid backup payload: data.${key} contains a non-object row`);
      }
    }
    const blocks: any[] = Array.isArray(data.blocks) ? data.blocks : [];
    // libraries were added after v0.1 — old exports simply lack them (like `blocks`)
    const libraries: any[] = Array.isArray(data.libraries) ? data.libraries : [];
    const libraryEntries: any[] = Array.isArray(data.libraryEntries) ? data.libraryEntries : [];

    const counts = await this.prisma.$transaction(
      async (tx) => {
        // ---- delete children first (self-referencing tables go in one statement each, which is safe) ----
        await tx.block.deleteMany();
        await tx.libraryEntry.deleteMany();
        await tx.library.deleteMany();
        await tx.habitLog.deleteMany();
        await tx.task.deleteMany();
        await tx.goal.deleteMany();
        await tx.page.deleteMany();
        await tx.habit.deleteMany();
        await tx.timeBlock.deleteMany();
        await tx.milestone.deleteMany();
        await tx.weeklyReview.deleteMany();
        await tx.monthlyReview.deleteMany();
        await tx.yearlyReview.deleteMany();
        await tx.book.deleteMany();
        await tx.asset.deleteMany();
        await tx.dailyEntry.deleteMany();
        await tx.setting.deleteMany();

        // workspace row itself is never deleted — only carry over a renamed name
        // (skip the update when unchanged so a same-data restore is a true no-op)
        if (data.workspace && typeof data.workspace.name === 'string' && data.workspace.name.trim()) {
          const current = await tx.workspace.findUnique({ where: { id: workspaceId() }, select: { name: true } });
          if (current && current.name !== data.workspace.name) {
            await tx.workspace.update({ where: { id: workspaceId() }, data: { name: data.workspace.name } });
          }
        }

        // ---- insert parents first ----
        const pages = orderHierarchical<any>(data.pages, (p) => p.parentId);
        const goals = orderHierarchical<any>(data.goals, (g) => g.parentGoalId);
        const orderedBlocks = orderHierarchical<any>(blocks, (b) => b.parentBlockId);
        // Older exports stored asset metadata without the required file fields and with a
        // `note` key Prisma would reject — normalise both shapes here.
        const assets = data.assets.map(({ note: _note, ...rest }: any) => ({
          kind: 'IMAGE',
          storagePath: '',
          mimeType: 'application/octet-stream',
          sizeBytes: 0,
          ...rest,
          workspaceId: rest.workspaceId ?? workspaceId(),
        }));

        const count = async (rows: any[], insert: (data: any[]) => Promise<{ count: number }>) =>
          rows.length ? (await insert(rows)).count : 0;

        return {
          pages: await count(pages, (d) => tx.page.createMany({ data: d })),
          blocks: await count(orderedBlocks, (d) => tx.block.createMany({ data: d })),
          libraries: await count(libraries, (d) => tx.library.createMany({ data: d })),
          libraryEntries: await count(libraryEntries, (d) => tx.libraryEntry.createMany({ data: d })),
          dailyEntries: await count(data.dailyEntries, (d) => tx.dailyEntry.createMany({ data: d })),
          goals: await count(goals, (d) => tx.goal.createMany({ data: d })),
          tasks: await count(data.tasks, (d) => tx.task.createMany({ data: d })),
          habits: await count(data.habits, (d) => tx.habit.createMany({ data: d })),
          habitLogs: await count(data.habitLogs, (d) => tx.habitLog.createMany({ data: d })),
          books: await count(data.books, (d) => tx.book.createMany({ data: d })),
          assets: await count(assets, (d) => tx.asset.createMany({ data: d })),
          milestones: await count(data.milestones, (d) => tx.milestone.createMany({ data: d })),
          timeBlocks: await count(data.timeBlocks, (d) => tx.timeBlock.createMany({ data: d })),
          weeklyReviews: await count(data.weeklyReviews, (d) => tx.weeklyReview.createMany({ data: d })),
          monthlyReviews: await count(data.monthlyReviews, (d) => tx.monthlyReview.createMany({ data: d })),
          yearlyReviews: await count(data.yearlyReviews, (d) => tx.yearlyReview.createMany({ data: d })),
          settings: await count(data.settings, (d) => tx.setting.createMany({ data: d })),
        };
      },
      { timeout: 15_000 },
    );

    return { ok: true, counts, warning: 'Restore complete. Photo files are not part of JSON backups — asset metadata only.' };
  }
}

@Module({ controllers: [BackupController] })
export class BackupModule {}
