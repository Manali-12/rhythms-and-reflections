import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ListWeeklyReviewsDto, UpsertWeeklyReviewDto } from './dto.js';
import { WeeklyReviewsService } from './weekly-reviews.service.js';

@Controller('weekly-reviews')
export class WeeklyReviewsController {
  constructor(private readonly service: WeeklyReviewsService) {}

  @Get()
  list(@Query() query: ListWeeklyReviewsDto) {
    return this.service.list(query);
  }

  @Get(':weekStart')
  get(@Param('weekStart') weekStart: string) {
    return this.service.get(weekStart);
  }

  @Put(':weekStart')
  upsert(@Param('weekStart') weekStart: string, @Body() dto: UpsertWeeklyReviewDto) {
    return this.service.upsert(weekStart, dto);
  }
}
