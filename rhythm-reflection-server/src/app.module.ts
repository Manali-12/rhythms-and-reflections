import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.js';
import { PrismaModule } from './database/prisma.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { DailyEntriesModule } from './modules/daily-entries/daily-entries.module.js';
import { HabitsModule } from './modules/habits/habits.module.js';
import { TasksModule } from './modules/tasks/tasks.module.js';
import { GoalsModule } from './modules/goals/goals.module.js';
import { BooksModule } from './modules/books/books.module.js';
import { AssetsModule } from './modules/assets/assets.module.js';
import { PagesModule } from './modules/pages/pages.module.js';
import { BackupModule } from './modules/backup/backup.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { TimeBlocksModule } from './modules/time-blocks/time-blocks.module.js';
import { WeeklyReviewsModule } from './modules/weekly-reviews/weekly-reviews.module.js';
import { MonthlyReviewsModule } from './modules/monthly-reviews/monthly-reviews.module.js';
import { YearlyReviewsModule } from './modules/yearly-reviews/yearly-reviews.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { MilestonesModule } from './modules/milestones/milestones.module.js';
import { LibrariesModule } from './modules/libraries/libraries.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    PrismaModule,
    HealthModule,
    PagesModule,
    DailyEntriesModule,
    GoalsModule,
    TasksModule,
    HabitsModule,
    BooksModule,
    AssetsModule,
    BackupModule,
    AuthModule,
    TimeBlocksModule,
    WeeklyReviewsModule,
    MonthlyReviewsModule,
    YearlyReviewsModule,
    SettingsModule,
    MilestonesModule,
    LibrariesModule,
  ],
})
export class AppModule {}
