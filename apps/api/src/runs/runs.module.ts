import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { ExecutionModule } from '../execution/execution.module';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';

@Module({
  imports: [EndpointsModule, ExecutionModule],
  controllers: [RunsController],
  providers: [RunsService],
})
export class RunsModule {}
