import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { BookStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';

const toDate = (v?: string | null) => (v ? new Date(`${v.slice(0, 10)}T00:00:00Z`) : null);

class CreateBookDto {
  @IsString() title!: string;
  @IsOptional() @IsString() author?: string;
  @IsOptional() @IsEnum(BookStatus) status?: BookStatus;
  @IsOptional() @IsInt() progressCurrent?: number;
  @IsOptional() @IsInt() progressTotal?: number;
  @IsOptional() @IsInt() @Min(1) @Max(5) rating?: number | null;
  @IsOptional() @IsString() startedAt?: string | null;
  @IsOptional() @IsString() finishedAt?: string | null;
  @IsOptional() @IsString() @MaxLength(24) spineColor?: string;
  @IsOptional() @IsString() @MaxLength(24) coverColor?: string;
  @IsOptional() @IsString() quotes?: string;
  @IsOptional() @IsString() takeaways?: string;
}
class UpdateBookDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() author?: string;
  @IsOptional() @IsEnum(BookStatus) status?: BookStatus;
  @IsOptional() @IsInt() progressCurrent?: number;
  @IsOptional() @IsInt() progressTotal?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsInt() @Min(1) @Max(5) rating?: number | null;
  @IsOptional() @IsString() startedAt?: string | null;
  @IsOptional() @IsString() finishedAt?: string | null;
  @IsOptional() @IsString() @MaxLength(24) spineColor?: string;
  @IsOptional() @IsString() @MaxLength(24) coverColor?: string;
  @IsOptional() @IsString() quotes?: string;
  @IsOptional() @IsString() takeaways?: string;
}

function bookData(dto: CreateBookDto | UpdateBookDto) {
  const data: Record<string, unknown> = { ...dto };
  if ('startedAt' in dto) data.startedAt = toDate(dto.startedAt);
  if ('finishedAt' in dto) data.finishedAt = toDate(dto.finishedAt);
  return data;
}

@Controller('books')
class BooksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@Query('status') status?: BookStatus) {
    return this.prisma.book.findMany({
      where: { workspaceId: workspaceId(), ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  create(@Body() dto: CreateBookDto) {
    return this.prisma.book.create({
      data: {
        ...bookData(dto),
        workspaceId: workspaceId(),
        title: dto.title,
        author: dto.author ?? '',
        status: dto.status ?? BookStatus.TO_READ,
      },
    });
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBookDto) {
    return this.prisma.book.update({ where: { id }, data: bookData(dto) });
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.book.delete({ where: { id } });
  }
}

@Module({ controllers: [BooksController] })
export class BooksModule {}
