import type { HttpMethod } from '../endpoints/endpoint.types';
import type { SecurityReport } from '../execution/execution.types';

export interface SecurityCheckRequest {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  timeoutMs: number;
  responseSizeLimitBytes: number;
  allowPrivateTargets: boolean;
}

export interface SecurityCheckResult {
  report: SecurityReport;
}
