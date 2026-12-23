import { Module } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { AssertionsController } from './assertions.controller';
import { AssertionsService } from './assertions.service';

@Module({
  controllers: [AssertionsController],
  providers: [AssertionsService, DatabaseService],
  exports: [AssertionsService],
})
export class AssertionsModule {}
