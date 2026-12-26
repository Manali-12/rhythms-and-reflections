import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';

/**
 * Key-value settings for the workspace (horizon icons, birthday, widget prefs…).
 * Values are arbitrary JSON, returned under their key: `{ birthday: "1990-05-04" }`.
 */
@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.setting.findMany({
      where: { workspaceId: workspaceId() },
      orderBy: { key: 'asc' },
    });
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  }

  async get(key: string) {
    const row = await this.prisma.setting.findUnique({
      where: { workspaceId_key: { workspaceId: workspaceId(), key } },
    });
    return row ? row.value : null;
  }

  upsert(key: string, value: unknown) {
    return this.prisma.setting.upsert({
      where: { workspaceId_key: { workspaceId: workspaceId(), key } },
      create: { workspaceId: workspaceId(), key, value: value as object },
      update: { value: value as object },
    });
  }
}
