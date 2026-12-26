import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateLibraryDto, CreateLibraryEntryDto, UpdateLibraryDto, UpdateLibraryEntryDto } from './dto.js';
import { LibrariesService } from './libraries.service.js';

@Controller('libraries')
export class LibrariesController {
  constructor(private readonly service: LibrariesService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Post()
  create(@Body() dto: CreateLibraryDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateLibraryDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Post(':id/entries')
  createEntry(@Param('id') id: string, @Body() dto: CreateLibraryEntryDto) {
    return this.service.createEntry(id, dto);
  }

  @Patch('entries/:entryId')
  updateEntry(@Param('entryId') entryId: string, @Body() dto: UpdateLibraryEntryDto) {
    return this.service.updateEntry(entryId, dto);
  }

  @Delete('entries/:entryId')
  removeEntry(@Param('entryId') entryId: string) {
    return this.service.removeEntry(entryId);
  }
}
