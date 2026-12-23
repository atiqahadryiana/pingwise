import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from './database/database.service';

interface HealthResponse {
  status: 'ok';
  service: 'pingwise-api';
}

interface DatabaseHealthResponse {
  status: 'ok';
  database: 'connected';
}

@Controller('health')
export class AppController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  health(): HealthResponse {
    return { status: 'ok', service: 'pingwise-api' };
  }

  @Get('db')
  async databaseHealth(): Promise<DatabaseHealthResponse> {
    await this.database.checkConnection();
    return { status: 'ok', database: 'connected' };
  }
}
