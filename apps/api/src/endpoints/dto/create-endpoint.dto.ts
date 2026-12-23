import { IsEnum, IsInt, IsObject, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';
import type { HttpMethod } from '../endpoint.types';

export class CreateEndpointDto {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsEnum(['GET', 'POST', 'PUT', 'DELETE'])
  method!: HttpMethod;

  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  url!: string;

  @IsObject()
  headers!: Record<string, string>;

  @IsOptional()
  @IsObject()
  body?: Record<string, unknown>;

  @IsOptional()
  @IsInt()
  @Min(1)
  timeout_ms?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  response_size_limit_bytes?: number;
}
