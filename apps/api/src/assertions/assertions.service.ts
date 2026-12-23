import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import Ajv from 'ajv';
import { DatabaseService } from '../database/database.service';
import type { AssertionRecord } from './assertion.types';
import type { UpsertAssertionsDto } from './dto/upsert-assertions.dto';
import type { AssertionResult, ExecutionResult } from '../execution/execution.types';

@Injectable()
export class AssertionsService {
  private readonly ajv = new Ajv({ allErrors: true, strict: false });

  constructor(private readonly database: DatabaseService) {}

  async findByEndpoint(endpointId: string): Promise<AssertionRecord | null> {
    const { data, error } = await this.database
      .getClient()
      .from('assertions')
      .select('*')
      .eq('endpoint_id', endpointId)
      .maybeSingle();
    if (error) {
      throw new ServiceUnavailableException('Could not load assertions');
    }
    return (data as AssertionRecord | null) ?? null;
  }

  async upsert(endpointId: string, dto: UpsertAssertionsDto): Promise<AssertionRecord> {
    const payload = { endpoint_id: endpointId, ...dto };
    const { data, error } = await this.database
      .getClient()
      .from('assertions')
      .upsert(payload, { onConflict: 'endpoint_id' })
      .select('*')
      .single();
    if (error || !data) {
      throw new ServiceUnavailableException('Could not save assertions');
    }
    return data as AssertionRecord;
  }

  evaluate(assertion: AssertionRecord | null, execution: ExecutionResult): AssertionResult[] {
    if (!assertion) {
      return [{
        name: 'Default 2xx response',
        passed: execution.statusCode !== null && execution.statusCode >= 200 && execution.statusCode < 300,
        reason: execution.statusCode !== null && execution.statusCode >= 200 && execution.statusCode < 300
          ? `Received ${execution.statusCode}`
          : `Expected 2xx, received ${execution.statusCode ?? 'no response'}`,
      }];
    }

    const results: AssertionResult[] = [];
    if (assertion.expected_status !== null) {
      const passed = execution.statusCode === assertion.expected_status;
      results.push({
        name: 'Expected status',
        passed,
        reason: passed
          ? `Received ${execution.statusCode}`
          : `Expected ${assertion.expected_status}, received ${execution.statusCode ?? 'no response'}`,
      });
    }

    if (assertion.response_field_jsonpath) {
      const actual = this.extractJsonPath(execution.body, assertion.response_field_jsonpath);
      const passed = actual.found && JSON.stringify(actual.value) === JSON.stringify(assertion.response_field_expected);
      results.push({
        name: 'Response field',
        passed,
        reason: passed
          ? `${assertion.response_field_jsonpath} matched`
          : actual.found
            ? `${assertion.response_field_jsonpath} was ${JSON.stringify(actual.value)}, expected ${JSON.stringify(assertion.response_field_expected)}`
            : `${assertion.response_field_jsonpath} was not found`,
      });
    }

    if (assertion.response_time_budget_ms !== null) {
      const passed = execution.responseTimeMs <= assertion.response_time_budget_ms;
      results.push({
        name: 'Response time budget',
        passed,
        reason: passed
          ? `${execution.responseTimeMs}ms was within ${assertion.response_time_budget_ms}ms`
          : `${execution.responseTimeMs}ms exceeded ${assertion.response_time_budget_ms}ms`,
      });
    }

    if (assertion.json_schema) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(execution.body);
      } catch {
        parsed = null;
      }
      const validate = this.ajv.compile(assertion.json_schema);
      const passed = parsed !== null && validate(parsed);
      results.push({
        name: 'JSON schema',
        passed,
        reason: passed
          ? 'Response matched the JSON schema'
          : parsed === null
            ? 'Response was not valid JSON'
            : `Schema validation failed: ${(validate.errors ?? []).map((error) => error.instancePath || error.message).join(', ')}`,
      });
    }

    if (results.length === 0) {
      return [{
        name: 'No assertions configured',
        passed: execution.statusCode !== null && execution.statusCode >= 200 && execution.statusCode < 300,
        reason: 'Configured checks are empty; 2xx is required',
      }];
    }
    return results;
  }

  private extractJsonPath(body: string, path: string): { found: boolean; value?: unknown } {
    let root: unknown;
    try {
      root = JSON.parse(body);
    } catch {
      return { found: false };
    }
    const normalized = path
      .trim()
      .replace(/^\$\./, '')
      .replace(/^\$/, '')
      .replace(/\[(\d+)\]/g, '.$1');
    if (!normalized) {
      return { found: true, value: root };
    }

    let current: unknown = root;
    for (const segment of normalized.split('.')) {
      if (Array.isArray(current) && /^\d+$/.test(segment)) {
        current = current[Number(segment)];
        if (typeof current === 'undefined') return { found: false };
        continue;
      }
      const arrayMatch = /^([^[]+)\[(\d+)\]$/.exec(segment);
      if (arrayMatch) {
        if (typeof current !== 'object' || current === null) return { found: false };
        const record = current as Record<string, unknown>;
        const array = record[arrayMatch[1]];
        if (!Array.isArray(array)) return { found: false };
        current = array[Number(arrayMatch[2])];
      } else if (/^(.+)\[(\d+)\]$/.test(segment)) {
        const match = /^(.+)\[(\d+)\]$/.exec(segment);
        if (!match || !Array.isArray(current)) return { found: false };
        current = current[Number(match[2])];
      } else {
        if (typeof current !== 'object' || current === null) return { found: false };
        current = (current as Record<string, unknown>)[segment];
      }
      if (typeof current === 'undefined') return { found: false };
    }
    return { found: true, value: current };
  }
}
