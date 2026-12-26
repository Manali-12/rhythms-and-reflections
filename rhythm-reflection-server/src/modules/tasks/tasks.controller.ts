import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { CarryOverTasksDto, CreateTaskDto, ReorderTasksDto, SetDayPriorityDto, UpdateTaskDto } from './dto.js';
import { TasksService } from './tasks.service.js';

@Controller('tasks')
export class TasksController {
  constructor(private readonly service: TasksService) {}

  @Get()
  list(@Query('from') from: string, @Query('to') to: string) {
    return this.service.list(from, to);
  }

  @Get('day/:date')
  day(@Param('date') date: string) {
    return this.service.day(date);
  }

  @Post()
  create(@Body() dto: CreateTaskDto) {
    return this.service.create(dto);
  }

  @Patch('reorder')
  reorder(@Body() dto: ReorderTasksDto) {
    return this.service.reorder(dto.ids);
  }

  @Get('priorities')
  priorities(@Query('from') from: string, @Query('to') to: string) {
    return this.service.priorities(from, to);
  }

  @Put('priority')
  setPriority(@Body() dto: SetDayPriorityDto) {
    return this.service.setPriority(dto);
  }

  @Post('carry-over')
  carryOver(@Body() dto: CarryOverTasksDto) {
    return this.service.carryOver(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
