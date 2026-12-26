import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CreateTimeBlockDto, UpdateTimeBlockDto } from './dto.js';
import { TimeBlocksService } from './time-blocks.service.js';

@Controller('time-blocks')
export class TimeBlocksController {
  constructor(private readonly service: TimeBlocksService) {}

  /** `?date=YYYY-MM-DD` for one day, or `?from=&to=` for an inclusive range. */
  @Get()
  list(@Query('date') date?: string, @Query('from') from?: string, @Query('to') to?: string) {
    if (!date && (!from || !to)) throw new BadRequestException('Provide date, or both from and to');
    return this.service.list(date, from, to);
  }

  @Post()
  create(@Body() dto: CreateTimeBlockDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTimeBlockDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
