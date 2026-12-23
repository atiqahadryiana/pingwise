import type { EndpointRecord } from '../src/endpoints/endpoint.types';
import type { EndpointsService } from '../src/endpoints/endpoints.service';
import type { ExecutionResult } from '../src/execution/execution.types';
import { BulkRunService } from '../src/runs/bulk-run.service';
import type { RunsService } from '../src/runs/runs.service';

describe('BulkRunService', () => {
  function endpoint(id: string): EndpointRecord {
    return {
      id,
      name: `Endpoint ${id}`,
      method: 'GET',
      url: `http://127.0.0.1:4010/${id}`,
      headers: {},
      body: null,
      timeout_ms: 1000,
      response_size_limit_bytes: 1048576,
      webhook_url_ciphertext: null,
      webhook_url_nonce: null,
      created_at: '',
      updated_at: '',
    };
  }

  function result(passed: boolean): ExecutionResult {
    return {
      statusCode: passed ? 200 : 500,
      statusLabel: passed ? 'Success' : 'Server Error',
      responseTimeMs: 10,
      body: '{}',
      formattedBody: '{}',
      contentType: 'application/json',
      isJson: true,
      passed,
      error: passed ? null : 'failed',
      oversize: false,
      redirectUrl: null,
      assertionResults: [],
    };
  }

  it('limits concurrency to 3 and reaches 100% when failures continue', async () => {
    const endpoints = ['1', '2', '3', '4', '5', '6'].map(endpoint);
    const endpointsService = {
      findAll: async (): Promise<EndpointRecord[]> => endpoints,
    } as EndpointsService;
    let active = 0;
    let maximum = 0;
    const runsService = {
      runEndpointForTrigger: async (_id: string, trigger: 'bulk'): Promise<ExecutionResult> => {
        expect(trigger).toBe('bulk');
        active += 1;
        maximum = Math.max(maximum, active);
        await new Promise((resolve) => setTimeout(resolve, 20));
        active -= 1;
        return result(_id !== '2');
      },
    } as unknown as RunsService;
    const service = new BulkRunService(endpointsService, runsService);
    const batch = await service.start();

    for (let attempt = 0; attempt < 100; attempt += 1) {
      const current = service.get(batch.id);
      if (current.status === 'completed') break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const completed = service.get(batch.id);
    expect(maximum).toBeLessThanOrEqual(3);
    expect(completed.status).toBe('completed');
    expect(completed.progress).toBe(100);
    expect(completed.completed).toBe(6);
    expect(completed.passed).toBe(5);
    expect(completed.failed).toBe(1);
  });

  it('completes an empty batch at 100%', async () => {
    const endpointsService = {
      findAll: async (): Promise<EndpointRecord[]> => [],
    } as EndpointsService;
    const runsService = {} as RunsService;
    const service = new BulkRunService(endpointsService, runsService);
    const batch = await service.start();

    expect(batch.status).toBe('completed');
    expect(batch.progress).toBe(100);
    expect(batch.total).toBe(0);
  });

  it('counts thrown run errors as failures and continues', async () => {
    const endpoints = [endpoint('1'), endpoint('2')];
    const endpointsService = {
      findAll: async (): Promise<EndpointRecord[]> => endpoints,
    } as EndpointsService;
    let calls = 0;
    const runsService = {
      runEndpointForTrigger: async (): Promise<ExecutionResult> => {
        calls += 1;
        throw new Error('run failed');
      },
    } as unknown as RunsService;
    const service = new BulkRunService(endpointsService, runsService);
    const batch = await service.start();
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (service.get(batch.id).status === 'completed') break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    const completed = service.get(batch.id);
    expect(calls).toBe(2);
    expect(completed.failed).toBe(2);
    expect(completed.progress).toBe(100);
  });
});
