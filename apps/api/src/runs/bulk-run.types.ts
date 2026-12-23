import type { ExecutionResult } from '../execution/execution.types';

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
