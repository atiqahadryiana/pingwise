import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { DatabaseService } from './database/database.service';
import { EndpointsModule } from './endpoints/endpoints.module';
import { RunsModule } from './runs/runs.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    ScheduleModule.forRoot(),
    EndpointsModule,
    RunsModule,
  ],
  controllers: [AppController],
  providers: [DatabaseService],
})
export class AppModule {}
