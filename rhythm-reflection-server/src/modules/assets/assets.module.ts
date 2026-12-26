import { BadRequestException, Body, Controller, Delete, Get, Module, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsISO8601, IsOptional, IsString } from 'class-validator';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../database/prisma.service.js';
import { workspaceId } from '../../database/workspace-context.js';

const uploadDir = process.env.UPLOAD_DIR || 'uploads';
if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

class UpdateAssetDto {
  @IsOptional() @IsString() captionMemory?: string;
  @IsOptional() @IsISO8601() capturedDate?: string;
  @IsOptional() @IsString() monthRef?: string;
}

@Controller('assets')
class AssetsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@Query('month') month?: string) {
    return this.prisma.asset.findMany({
      where: { workspaceId: workspaceId(), ...(month ? { monthRef: month } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: uploadDir,
        filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
      }),
      limits: { fileSize: 12 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) return cb(new BadRequestException('Only image files are allowed'), false);
        cb(null, true);
      },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { captionMemory?: string; capturedDate?: string; monthRef?: string },
  ) {
    if (!file) throw new BadRequestException('File is required');
    const capturedDate = body.capturedDate ? new Date(`${body.capturedDate}T00:00:00.000Z`) : null;
    return this.prisma.asset.create({
      data: {
        workspaceId: workspaceId(),
        fileName: file.filename,
        storagePath: join(uploadDir, file.filename),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        captionMemory: body.captionMemory || '',
        capturedDate,
        monthRef: body.monthRef || (capturedDate ? capturedDate.toISOString().slice(0, 7) : null),
        tags: [],
      },
    });
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAssetDto) {
    return this.prisma.asset.update({
      where: { id },
      data: {
        ...(dto.captionMemory !== undefined ? { captionMemory: dto.captionMemory } : {}),
        ...(dto.capturedDate !== undefined ? { capturedDate: new Date(`${dto.capturedDate}T00:00:00.000Z`) } : {}),
        ...(dto.monthRef !== undefined ? { monthRef: dto.monthRef } : {}),
      },
    });
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.asset.delete({ where: { id } });
  }
}

@Module({ controllers: [AssetsController] })
export class AssetsModule {}
