import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { ExecutionModule } from '../execution/execution.module';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';
import { AssertionsModule } from '../assertions/assertions.module';
import { DatabaseService } from '../database/database.service';

@Module({
  imports: [EndpointsModule, ExecutionModule, AssertionsModule],
  controllers: [RunsController],
  providers: [RunsService, DatabaseService],
})
export class RunsModule {}
