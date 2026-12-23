import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import type { AssertionRecord } from './assertion.types';
import { AssertionsService } from './assertions.service';
import { UpsertAssertionsDto } from './dto/upsert-assertions.dto';

@Controller('endpoints')
export class AssertionsController {
  constructor(private readonly assertions: AssertionsService) {}

  @Get(':id/assertions')
  findOne(@Param('id') id: string): Promise<AssertionRecord | null> {
    return this.assertions.findByEndpoint(id);
  }

  @Put(':id/assertions')
  upsert(
    @Param('id') id: string,
    @Body() dto: UpsertAssertionsDto,
  ): Promise<AssertionRecord> {
    return this.assertions.upsert(id, dto);
  }
}
