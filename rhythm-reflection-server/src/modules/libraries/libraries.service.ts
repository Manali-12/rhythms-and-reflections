import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';
import { CreateLibraryDto, CreateLibraryEntryDto, UpdateLibraryDto, UpdateLibraryEntryDto } from './dto.js';

/**
 * 📚 User-created libraries (Month → Library → “+ New library”).
 * Built-in libraries (Books, Photo memories) keep their own modules — this is
 * only for the free-form collections the user defines (text / photo / both).
 * Photos are compressed data-URLs so they ride the JSON + Drive backups.
 */
@Injectable()
export class LibrariesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.library.findMany({
      where: { workspaceId: workspaceId() },
      include: { entries: { orderBy: { createdAt: 'desc' } } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  create(dto: CreateLibraryDto) {
    return this.prisma.library.create({
      data: {
        workspaceId: workspaceId(),
        name: dto.name,
        emoji: dto.emoji?.trim() || '📁',
        kind: dto.kind ?? 'TEXT',
      },
      include: { entries: true },
    });
  }

  async update(id: string, dto: UpdateLibraryDto) {
    await this.mustBeMine(id);
    return this.prisma.library.update({ where: { id }, data: dto, include: { entries: true } });
  }

  async remove(id: string) {
    await this.mustBeMine(id);
    // entries cascade with the library row
    return this.prisma.library.delete({ where: { id } });
  }

  async createEntry(libraryId: string, dto: CreateLibraryEntryDto) {
    await this.mustBeMine(libraryId);
    return this.prisma.libraryEntry.create({
      data: {
        workspaceId: workspaceId(),
        libraryId,
        title: dto.title ?? '',
        text: dto.text ?? '',
        photo: dto.photo ?? null,
      },
    });
  }

  async updateEntry(entryId: string, dto: UpdateLibraryEntryDto) {
    await this.mustBeEntryMine(entryId);
    return this.prisma.libraryEntry.update({
      where: { id: entryId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.text !== undefined ? { text: dto.text } : {}),
        ...(dto.photo !== undefined ? { photo: dto.photo || null } : {}),
      },
    });
  }

  async removeEntry(entryId: string) {
    await this.mustBeEntryMine(entryId);
    return this.prisma.libraryEntry.delete({ where: { id: entryId } });
  }

  /** Multi-user guard: ids from another workspace must404, not 403-probe. */
  private async mustBeMine(id: string) {
    const row = await this.prisma.library.findFirst({ where: { id, workspaceId: workspaceId() } });
    if (!row) throw new NotFoundException('Library not found');
    return row;
  }

  private async mustBeEntryMine(id: string) {
    const row = await this.prisma.libraryEntry.findFirst({ where: { id, workspaceId: workspaceId() } });
    if (!row) throw new NotFoundException('Library entry not found');
    return row;
  }
}
