import { Controller, Param, Post } from '@nestjs/common';
import type { ExecutionResult } from '../execution/execution.types';
import { RunsService } from './runs.service';

@Controller('endpoints')
export class RunsController {
  constructor(private readonly runs: RunsService) {}

  @Post(':id/run')
  run(@Param('id') id: string): Promise<ExecutionResult> {
    return this.runs.runEndpoint(id);
  }
}
