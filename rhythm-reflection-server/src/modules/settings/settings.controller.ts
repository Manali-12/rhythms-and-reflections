import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { UpsertSettingDto } from './dto.js';
import { SettingsService } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  /** All settings as `{ key: value }`. */
  @Get()
  list() {
    return this.service.list();
  }

  @Get(':key')
  get(@Param('key') key: string) {
    return this.service.get(key);
  }

  @Put(':key')
  upsert(@Param('key') key: string, @Body() dto: UpsertSettingDto) {
    return this.service.upsert(key, dto.value);
  }
}
