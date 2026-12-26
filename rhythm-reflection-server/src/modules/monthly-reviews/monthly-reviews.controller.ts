import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ListMonthlyReviewsDto, UpsertMonthlyReviewDto } from './dto.js';
import { MonthlyReviewsService } from './monthly-reviews.service.js';

@Controller('monthly-reviews')
export class MonthlyReviewsController {
  constructor(private readonly service: MonthlyReviewsService) {}

  @Get()
  list(@Query() query: ListMonthlyReviewsDto) {
    return this.service.list(query);
  }

  @Get(':month')
  get(@Param('month') month: string) {
    return this.service.get(month);
  }

  @Put(':month')
  upsert(@Param('month') month: string, @Body() dto: UpsertMonthlyReviewDto) {
    return this.service.upsert(month, dto);
  }
}
