import { Module } from '@nestjs/common';
import { YearlyReviewsController } from './yearly-reviews.controller.js';
import { YearlyReviewsService } from './yearly-reviews.service.js';

@Module({
  controllers: [YearlyReviewsController],
  providers: [YearlyReviewsService],
})
export class YearlyReviewsModule {}
