import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { ExecutionResult } from '../execution/execution.types';
import { RunsService } from './runs.service';
import type { RunHistoryPage } from './run.types';
import { HistoryQueryDto } from './dto/history-query.dto';

@Controller('endpoints')
export class RunsController {
  constructor(private readonly runs: RunsService) {}

  @Post(':id/run')
  run(@Param('id') id: string): Promise<ExecutionResult> {
    return this.runs.runEndpoint(id);
  }

  @Get(':id/history')
  history(
    @Param('id') id: string,
    @Query() query: HistoryQueryDto,
  ): Promise<RunHistoryPage> {
    return this.runs.history(id, query);
  }
}
