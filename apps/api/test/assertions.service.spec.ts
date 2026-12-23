import { AssertionsService } from '../src/assertions/assertions.service';
import type { AssertionRecord } from '../src/assertions/assertion.types';
import type { DatabaseService } from '../src/database/database.service';
import type { ExecutionResult } from '../src/execution/execution.types';

function execution(overrides: Partial<ExecutionResult> = {}): ExecutionResult {
  return {
    statusCode: 200,
    statusLabel: 'Success',
    responseTimeMs: 50,
    body: '{"token":"abc","ok":true,"items":[{"id":1}]}',
    formattedBody: '',
    contentType: 'application/json',
    isJson: true,
    passed: true,
    error: null,
    oversize: false,
    redirectUrl: null,
    assertionResults: [],
    ...overrides,
  };
}

function assertion(overrides: Partial<AssertionRecord> = {}): AssertionRecord {
  return {
    id: '1',
    endpoint_id: 'endpoint',
    expected_status: null,
    response_field_jsonpath: null,
    response_field_expected: undefined,
    response_time_budget_ms: null,
    json_schema: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

describe('AssertionsService', () => {
  const service = new AssertionsService({} as DatabaseService);

  it('passes 2xx by default and fails non-2xx', () => {
    expect(service.evaluate(null, execution())[0]).toMatchObject({ passed: true });
    expect(service.evaluate(null, execution({ statusCode: 404, statusLabel: 'Client Error' }))[0])
      .toMatchObject({ passed: false });
  });

  it('checks expected status, field, response time, and schema', () => {
    const results = service.evaluate(assertion({
      expected_status: 200,
      response_field_jsonpath: '$.token',
      response_field_expected: 'abc',
      response_time_budget_ms: 100,
      json_schema: {
        type: 'object',
        required: ['token', 'ok'],
        properties: { token: { type: 'string' }, ok: { type: 'boolean' } },
      },
    }), execution());
    expect(results).toHaveLength(4);
    expect(results.every((result) => result.passed)).toBe(true);
  });

  it('reports each failing check with a reason', () => {
    const results = service.evaluate(assertion({
      expected_status: 201,
      response_field_jsonpath: '$.missing',
      response_field_expected: 'value',
      response_time_budget_ms: 10,
      json_schema: { type: 'object', required: ['missing'] },
    }), execution());
    expect(results).toHaveLength(4);
    expect(results.every((result) => !result.passed)).toBe(true);
    expect(results.map((result) => result.reason).every((reason) => reason.length > 0)).toBe(true);
  });

  it('handles non-JSON responses for schema and field checks', () => {
    const results = service.evaluate(assertion({
      response_field_jsonpath: '$.token',
      response_field_expected: 'abc',
      json_schema: { type: 'object' },
    }), execution({ body: 'plain text', isJson: false }));
    expect(results.every((result) => !result.passed)).toBe(true);
  });
});
