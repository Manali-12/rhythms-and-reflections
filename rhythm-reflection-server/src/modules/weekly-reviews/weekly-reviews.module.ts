import { Module } from '@nestjs/common';
import { WeeklyReviewsController } from './weekly-reviews.controller.js';
import { WeeklyReviewsService } from './weekly-reviews.service.js';

@Module({
  controllers: [WeeklyReviewsController],
  providers: [WeeklyReviewsService],
})
export class WeeklyReviewsModule {}
