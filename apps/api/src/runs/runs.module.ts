import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { ExecutionModule } from '../execution/execution.module';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';
import { AssertionsModule } from '../assertions/assertions.module';
import { DatabaseService } from '../database/database.service';
import { BulkRunController } from './bulk-run.controller';
import { BulkRunService } from './bulk-run.service';

@Module({
  imports: [EndpointsModule, ExecutionModule, AssertionsModule],
  controllers: [RunsController, BulkRunController],
  providers: [RunsService, BulkRunService, DatabaseService],
})
export class RunsModule {}
