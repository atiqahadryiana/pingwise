import type { HttpMethod } from '../endpoints/endpoint.types';

export interface ExecutionRequest {
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
  timeoutMs: number;
  responseSizeLimitBytes: number;
  allowPrivateTargets: boolean;
}

export interface ExecutionResult {
  statusCode: number | null;
  statusLabel: 'Success' | 'Redirect' | 'Client Error' | 'Server Error' | 'Failed';
  responseTimeMs: number;
  body: string;
  formattedBody: string;
  contentType: string | null;
  isJson: boolean;
  passed: boolean;
  error: string | null;
  oversize: boolean;
  redirectUrl: string | null;
  assertionResults: AssertionResult[];
}

export interface AssertionResult {
  name: string;
  passed: boolean;
  reason: string;
}
