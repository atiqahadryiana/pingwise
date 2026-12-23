import { Transform } from 'class-transformer';
import { IsOptional, IsInt, Min, Max, IsIn, IsISO8601 } from 'class-validator';

export class HistoryQueryDto {
  @IsOptional()
  @Transform(({ value }): number => Number(value))
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Transform(({ value }): number => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @IsIn(['pass', 'fail', '2xx', '3xx', '4xx', '5xx', 'failed'])
  status?: 'pass' | 'fail' | '2xx' | '3xx' | '4xx' | '5xx' | 'failed';
}
