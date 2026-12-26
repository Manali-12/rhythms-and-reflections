import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CreateMilestoneDto, ListMilestonesDto, ReorderMilestonesDto, UpdateMilestoneDto } from './dto.js';
import { MilestonesService } from './milestones.service.js';

@Controller('milestones')
export class MilestonesController {
  constructor(private readonly service: MilestonesService) {}

  @Get()
  list(@Query() query: ListMilestonesDto) {
    return this.service.list(query);
  }

  @Post()
  create(@Body() dto: CreateMilestoneDto) {
    return this.service.create(dto);
  }

  @Patch('reorder')
  reorder(@Body() dto: ReorderMilestonesDto) {
    return this.service.reorder(dto.ids);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateMilestoneDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
