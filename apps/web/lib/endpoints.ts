export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface EndpointRecord {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
  timeout_ms: number;
  response_size_limit_bytes: number;
  created_at: string;
  updated_at: string;
}

export interface EndpointInput {
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: Record<string, unknown>;
  timeout_ms: number;
  response_size_limit_bytes: number;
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
  securityReport?: SecurityReport;
}

export interface SecurityFinding {
  code: string;
  severity: 'pass' | 'info' | 'warning' | 'blocked';
  title: string;
  detail: string;
}

export interface SecurityReport {
  passed: boolean;
  score: number;
  findings: SecurityFinding[];
}

export interface SecurityCheckResult {
  report: SecurityReport;
}

export interface AssertionResult {
  name: string;
  passed: boolean;
  reason: string;
}

export interface AssertionInput {
  expected_status?: number;
  response_field_jsonpath?: string;
  response_field_expected?: unknown;
  response_time_budget_ms?: number;
  json_schema?: Record<string, unknown>;
}

export interface RunRecord {
  id: string;
  endpoint_id: string;
  environment_id: string | null;
  status_code: number | null;
  response_time_ms: number | null;
  response_body: string | null;
  passed: boolean | null;
  trigger_type: 'manual' | 'bulk' | 'schedule' | 'chain';
  error_message: string | null;
  created_at: string;
}

export interface RunHistoryPage {
  items: RunRecord[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface BulkRunItem {
  endpointId: string;
  name: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  result: ExecutionResult | null;
}

export interface BulkRunBatch {
  id: string;
  status: 'running' | 'completed';
  total: number;
  completed: number;
  progress: number;
  passed: number;
  failed: number;
  items: BulkRunItem[];
}

const apiBaseUrl =
  process.env.NEXT_PUBLIC_PINGWISE_API_URL ?? 'http://127.0.0.1:3001/api';

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    if (text) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (typeof parsed === 'object' && parsed !== null && 'message' in parsed) {
          const value = (parsed as { message: unknown }).message;
          message = Array.isArray(value) ? value.join(', ') : String(value);
        }
      } catch {
        message = text;
      }
    }
    throw new Error(message);
  }
  return text ? (JSON.parse(text) as T) : ({} as T);
}

export const endpointService = {
  async list(): Promise<EndpointRecord[]> {
    const response = await fetch(`${apiBaseUrl}/endpoints`, { cache: 'no-store' });
    return parseResponse<EndpointRecord[]>(response);
  },

  async create(input: EndpointInput): Promise<EndpointRecord> {
    const response = await fetch(`${apiBaseUrl}/endpoints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseResponse<EndpointRecord>(response);
  },

  async update(id: string, input: EndpointInput): Promise<EndpointRecord> {
    const response = await fetch(`${apiBaseUrl}/endpoints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseResponse<EndpointRecord>(response);
  },

  async remove(id: string): Promise<void> {
    const response = await fetch(`${apiBaseUrl}/endpoints/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await parseResponse<{ deleted: true }>(response);
  },

  async run(id: string): Promise<ExecutionResult> {
    const response = await fetch(`${apiBaseUrl}/endpoints/${encodeURIComponent(id)}/run`, {
      method: 'POST',
    });
    return parseResponse<ExecutionResult>(response);
  },

  async getAssertions(id: string): Promise<AssertionInput | null> {
    const response = await fetch(`${apiBaseUrl}/endpoints/${encodeURIComponent(id)}/assertions`, { cache: 'no-store' });
    return parseResponse<AssertionInput | null>(response);
  },

  async saveAssertions(id: string, input: AssertionInput): Promise<AssertionInput> {
    const response = await fetch(`${apiBaseUrl}/endpoints/${encodeURIComponent(id)}/assertions`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseResponse<AssertionInput>(response);
  },

  async history(
    id: string,
    page: number,
    pageSize: number,
    status?: string,
    from?: string,
    to?: string,
  ): Promise<RunHistoryPage> {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (status) params.set('status', status);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const response = await fetch(
      `${apiBaseUrl}/endpoints/${encodeURIComponent(id)}/history?${params.toString()}`,
      { cache: 'no-store' },
    );
    return parseResponse<RunHistoryPage>(response);
  },

  async startBulkRun(): Promise<BulkRunBatch> {
    const response = await fetch(`${apiBaseUrl}/bulk/runs`, { method: 'POST' });
    return parseResponse<BulkRunBatch>(response);
  },

  async getBulkRun(id: string): Promise<BulkRunBatch> {
    const response = await fetch(`${apiBaseUrl}/bulk/runs/${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    return parseResponse<BulkRunBatch>(response);
  },

  async securityCheck(id: string): Promise<SecurityCheckResult> {
    const response = await fetch(
      `${apiBaseUrl}/endpoints/${encodeURIComponent(id)}/security-check`,
      { method: 'POST' },
    );
    return parseResponse<SecurityCheckResult>(response);
  },
};
