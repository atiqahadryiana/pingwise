export interface AssertionRecord {
  id: string;
  endpoint_id: string;
  expected_status: number | null;
  response_field_jsonpath: string | null;
  response_field_expected: unknown;
  response_time_budget_ms: number | null;
  json_schema: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}
