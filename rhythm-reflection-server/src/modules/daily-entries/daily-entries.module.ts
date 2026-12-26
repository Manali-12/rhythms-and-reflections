import { Module } from '@nestjs/common';
import { DailyEntriesController } from './daily-entries.controller.js';
import { DailyEntriesService } from './daily-entries.service.js';

@Module({
  controllers: [DailyEntriesController],
  providers: [DailyEntriesService],
  exports: [DailyEntriesService],
})
export class DailyEntriesModule {}
