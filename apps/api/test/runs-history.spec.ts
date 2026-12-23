import type { ConfigService } from '@nestjs/config';
import type { AssertionsService } from '../src/assertions/assertions.service';
import type { DatabaseService } from '../src/database/database.service';
import type { EndpointsService } from '../src/endpoints/endpoints.service';
import type { ExecutionService } from '../src/execution/execution.service';
import type { ExecutionResult } from '../src/execution/execution.types';
import type { RunRecord } from '../src/runs/run.types';
import { RunsService } from '../src/runs/runs.service';

class FakeRunTable {
  private filters: Array<(run: RunRecord) => boolean> = [];

  constructor(private readonly rows: RunRecord[]) {}

  insert(row: Omit<RunRecord, 'id' | 'created_at'>): { error: null } {
    this.rows.unshift({
      ...row,
      id: String(this.rows.length + 1),
      created_at: '2026-12-23T12:00:00.000Z',
    });
    return { error: null };
  }

  select(columns: string, options: unknown): this {
    void columns;
    void options;
    return this;
  }

  eq(column: keyof RunRecord, value: unknown): this {
    this.filters.push((run) => run[column] === value);
    return this;
  }

  gte(column: keyof RunRecord, value: unknown): this {
    this.filters.push((run) => typeof run[column] === 'number' &&
      typeof value === 'number' ? (run[column] as number) >= value : true);
    if (column === 'created_at') {
      this.filters.pop();
      this.filters.push((run) => run.created_at >= String(value));
    }
    return this;
  }

  lte(column: keyof RunRecord, value: unknown): this {
    this.filters.push((run) => typeof run[column] === 'number' &&
      typeof value === 'number' ? (run[column] as number) <= value : true);
    if (column === 'created_at') {
      this.filters.pop();
      this.filters.push((run) => run.created_at <= String(value));
    }
    return this;
  }

  is(column: keyof RunRecord, value: unknown): this {
    this.filters.push((run) => run[column] === value);
    return this;
  }

  order(column: string, options: unknown): this {
    void column;
    void options;
    return this;
  }

  async range(from: number, to: number): Promise<{ data: RunRecord[]; count: number; error: null }> {
    const filtered = this.rows.filter((run) => this.filters.every((filter) => filter(run)));
    this.filters = [];
    return { data: filtered.slice(from, to + 1), count: filtered.length, error: null };
  }
}

class FakeDatabase {
  constructor(public readonly table: FakeRunTable) {}
  getClient(): FakeDatabase {
    return this;
  }
  from(tableName: string): FakeRunTable {
    if (tableName !== 'runs') throw new Error('Unexpected table');
    return this.table;
  }
}

describe('Run history', () => {
  const rows: RunRecord[] = [
    {
      id: '1', endpoint_id: 'endpoint', environment_id: null, status_code: 200,
      response_time_ms: 25, response_body: '{"ok":true}', passed: true,
      trigger_type: 'manual', error_message: null, created_at: '2026-12-23T12:00:00.000Z',
    },
    {
      id: '2', endpoint_id: 'endpoint', environment_id: null, status_code: 500,
      response_time_ms: 40, response_body: '{"error":"broken"}', passed: false,
      trigger_type: 'manual', error_message: null, created_at: '2026-12-22T12:00:00.000Z',
    },
  ];
  const table = new FakeRunTable(rows);
  const database = new FakeDatabase(table);

  const service = new RunsService(
    {} as EndpointsService,
    {} as ExecutionService,
    {} as ConfigService,
    {} as AssertionsService,
    database as unknown as DatabaseService,
  );

  it('saves timestamp, status, latency, body, pass/fail and trigger type', async () => {
    const result: ExecutionResult = {
      statusCode: 200, statusLabel: 'Success', responseTimeMs: 35,
      body: '{"saved":true}', formattedBody: '', contentType: 'application/json',
      isJson: true, passed: true, error: null, oversize: false,
      redirectUrl: null, assertionResults: [],
    };
    await service.saveRun('endpoint', result, 'manual');
    expect(rows[0]).toMatchObject({
      endpoint_id: 'endpoint', status_code: 200, response_time_ms: 35,
      response_body: '{"saved":true}', passed: true, trigger_type: 'manual',
    });
  });

  it('filters status and returns paginated history', async () => {
    const passed = await service.history('endpoint', { page: 1, pageSize: 1, status: 'pass' });
    expect(passed.items).toHaveLength(1);
    expect(passed.items[0].passed).toBe(true);
    expect(passed.total).toBe(2);
    expect(passed.totalPages).toBe(2);

    const secondPage = await service.history('endpoint', { page: 2, pageSize: 1 });
    expect(secondPage.items).toHaveLength(1);
  });

  it('filters date ranges', async () => {
    const page = await service.history('endpoint', {
      page: 1,
      pageSize: 20,
      from: '2026-12-23T00:00:00.000Z',
    });
    expect(page.items.every((run) => run.created_at >= '2026-12-23T00:00:00.000Z')).toBe(true);
  });
});
