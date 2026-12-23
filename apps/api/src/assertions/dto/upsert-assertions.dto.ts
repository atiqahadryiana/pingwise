import { IsInt, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpsertAssertionsDto {
  @IsOptional()
  @IsInt()
  @Min(100)
  expected_status?: number;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  response_field_jsonpath?: string;

  @IsOptional()
  response_field_expected?: unknown;

  @IsOptional()
  @IsInt()
  @Min(1)
  response_time_budget_ms?: number;

  @IsOptional()
  @IsObject()
  json_schema?: Record<string, unknown>;
}
