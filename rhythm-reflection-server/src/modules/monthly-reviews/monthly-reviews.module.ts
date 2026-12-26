import { Module } from '@nestjs/common';
import { MonthlyReviewsController } from './monthly-reviews.controller.js';
import { MonthlyReviewsService } from './monthly-reviews.service.js';

@Module({
  controllers: [MonthlyReviewsController],
  providers: [MonthlyReviewsService],
})
export class MonthlyReviewsModule {}
