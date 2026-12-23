import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class DatabaseService {
  private readonly client: SupabaseClient;

  constructor(config: ConfigService) {
    const environment = config.get<string>('PINGWISE_ENV', 'development');
    const url =
      environment === 'test'
        ? config.get<string>('SUPABASE_TEST_URL')
        : config.get<string>('SUPABASE_URL');
    const key =
      environment === 'test'
        ? config.get<string>('SUPABASE_TEST_SERVICE_ROLE_KEY') ??
          config.get<string>('SUPABASE_TEST_ANON_KEY')
        : config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ??
          config.get<string>('SUPABASE_ANON_KEY');

    if (!url || !key) {
      throw new Error(`Supabase ${environment} database configuration is missing`);
    }

    this.client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async checkConnection(): Promise<void> {
    const { error } = await this.client.from('pingwise_migrations').select('version').limit(1);
    if (error) {
      throw new ServiceUnavailableException('Database connection check failed');
    }
  }

  getClient(): SupabaseClient {
    return this.client;
  }
}
