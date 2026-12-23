import { Module } from '@nestjs/common';
import { ExecutionService } from './execution.service';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [SecurityModule],
  providers: [ExecutionService],
  exports: [ExecutionService],
})
export class ExecutionModule {}
