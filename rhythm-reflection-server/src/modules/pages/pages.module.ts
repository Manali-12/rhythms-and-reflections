import { Module } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';

@Controller('pages')
class PagesController {
  @Get()
  list() { return []; }
}

@Module({ controllers: [PagesController] })
export class PagesModule {}
