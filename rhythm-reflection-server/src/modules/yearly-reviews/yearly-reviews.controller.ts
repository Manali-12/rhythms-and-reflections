import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { UpsertYearlyReviewDto } from './dto.js';
import { YearlyReviewsService } from './yearly-reviews.service.js';

@Controller('yearly-reviews')
export class YearlyReviewsController {
  constructor(private readonly service: YearlyReviewsService) {}

  @Get(':year')
  get(@Param('year') year: string) {
    return this.service.get(year);
  }

  @Put(':year')
  upsert(@Param('year') year: string, @Body() dto: UpsertYearlyReviewDto) {
    return this.service.upsert(year, dto);
  }
}
