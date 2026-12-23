import { Controller, Get, Param, Post } from '@nestjs/common';
import type { BulkRunBatch } from './bulk-run.types';
import { BulkRunService } from './bulk-run.service';

@Controller('bulk')
export class BulkRunController {
  constructor(private readonly bulkRuns: BulkRunService) {}

  @Post('runs')
  start(): Promise<BulkRunBatch> {
    return this.bulkRuns.start();
  }

  @Get('runs/:id')
  get(@Param('id') id: string): BulkRunBatch {
    return this.bulkRuns.get(id);
  }
}
