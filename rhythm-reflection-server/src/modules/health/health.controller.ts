import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    // lightweight DB check
    await this.prisma.$queryRaw`SELECT 1`;
    return { ok: true, service: 'rhythm-reflection-server', timestamp: new Date().toISOString() };
  }
}
