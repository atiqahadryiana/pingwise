import { Module } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { EndpointsController } from './endpoints.controller';
import { EndpointsService } from './endpoints.service';

@Module({
  controllers: [EndpointsController],
  providers: [EndpointsService, DatabaseService],
  exports: [EndpointsService],
})
export class EndpointsModule {}
