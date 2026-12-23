import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { EndpointRecord } from './endpoint.types';
import type { CreateEndpointDto } from './dto/create-endpoint.dto';
import type { UpdateEndpointDto } from './dto/update-endpoint.dto';

interface InsertEndpointPayload {
  name: string;
  method: CreateEndpointDto['method'];
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
  timeout_ms: number;
  response_size_limit_bytes: number;
}

@Injectable()
export class EndpointsService {
  constructor(private readonly database: DatabaseService) {}

  async findAll(): Promise<EndpointRecord[]> {
    const { data, error } = await this.database
      .getClient()
      .from('endpoints')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new ServiceUnavailableException('Could not load endpoints');
    }

    return (data as EndpointRecord[] | null) ?? [];
  }

  async findOne(id: string): Promise<EndpointRecord> {
    const { data, error } = await this.database
      .getClient()
      .from('endpoints')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new ServiceUnavailableException('Could not load endpoint');
    }
    if (!data) {
      throw new NotFoundException('Endpoint not found');
    }

    return data as EndpointRecord;
  }

  async create(dto: CreateEndpointDto): Promise<EndpointRecord> {
    const payload: InsertEndpointPayload = {
      name: dto.name,
      method: dto.method,
      url: dto.url,
      headers: dto.headers,
      body: dto.body ?? null,
      timeout_ms: dto.timeout_ms ?? 10000,
      response_size_limit_bytes: dto.response_size_limit_bytes ?? 1048576,
    };
    const { data, error } = await this.database
      .getClient()
      .from('endpoints')
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      throw new ServiceUnavailableException('Could not create endpoint');
    }

    return data as EndpointRecord;
  }

  async update(id: string, dto: UpdateEndpointDto): Promise<EndpointRecord> {
    await this.findOne(id);
    const { data, error } = await this.database
      .getClient()
      .from('endpoints')
      .update(dto)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw new ServiceUnavailableException('Could not update endpoint');
    }

    return data as EndpointRecord;
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    const { error } = await this.database
      .getClient()
      .from('endpoints')
      .delete()
      .eq('id', id);

    if (error) {
      throw new ServiceUnavailableException('Could not delete endpoint');
    }
  }
}
