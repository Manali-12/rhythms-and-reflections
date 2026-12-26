import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { CreateHabitDto, UpdateHabitDto, UpsertHabitLogDto } from './dto.js';
import { HabitsService } from './habits.service.js';

@Controller()
export class HabitsController {
  constructor(private readonly service: HabitsService) {}

  @Get('habits')
  list() {
    return this.service.list();
  }

  @Post('habits')
  create(@Body() dto: CreateHabitDto) {
    return this.service.create(dto);
  }

  @Patch('habits/:id')
  update(@Param('id') id: string, @Body() dto: UpdateHabitDto) {
    return this.service.update(id, dto);
  }

  @Delete('habits/:id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Get('habit-logs')
  listLogs(@Query('from') from: string, @Query('to') to: string) {
    return this.service.listLogs(from, to);
  }

  @Put('habits/:habitId/logs/:date')
  upsertLog(@Param('habitId') habitId: string, @Param('date') date: string, @Body() dto: UpsertHabitLogDto) {
    return this.service.upsertLog(habitId, date, dto);
  }

  @Get('habits/stats')
  stats(@Query('month') month: string) {
    return this.service.stats(month);
  }
}
