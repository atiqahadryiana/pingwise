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
  webhook_url_ciphertext: string | null;
  webhook_url_nonce: string | null;
  created_at: string;
  updated_at: string;
}
