export type RunTriggerType = 'manual' | 'bulk' | 'schedule' | 'chain';

export interface RunRecord {
  id: string;
  endpoint_id: string;
  environment_id: string | null;
  status_code: number | null;
  response_time_ms: number | null;
  response_body: string | null;
  passed: boolean | null;
  trigger_type: RunTriggerType;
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
