import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { DailyEntriesService } from './daily-entries.service.js';
import { DailyEntryQueryDto, MergeCountersDto, UpsertDailyEntryDto } from './dto.js';

@Controller('daily-entries')
export class DailyEntriesController {
  constructor(private readonly service: DailyEntriesService) {}

  @Get()
  list(@Query() query: DailyEntryQueryDto) {
    return this.service.listRange(query.from, query.to);
  }

  /** 📸 Days with a photo of the day in a range (powers the Gallery page). */
  @Get('photos')
  photos(@Query() query: DailyEntryQueryDto) {
    return this.service.listPhotos(query.from, query.to);
  }

  @Get(':date')
  get(@Param('date') date: string) {
    return this.service.getByDate(date);
  }

  @Put(':date')
  upsert(@Param('date') date: string, @Body() dto: UpsertDailyEntryDto) {
    return this.service.upsert(date, dto);
  }

  /** Merge widget counters for the day (`{water: 3}` sets only `water`). */
  @Put(':date/counters')
  mergeCounters(@Param('date') date: string, @Body() dto: MergeCountersDto) {
    return this.service.mergeCounters(date, dto.counters);
  }
}
