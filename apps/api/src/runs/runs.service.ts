import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EndpointsService } from '../endpoints/endpoints.service';
import { ExecutionService } from '../execution/execution.service';
import type { ExecutionResult } from '../execution/execution.types';
import { AssertionsService } from '../assertions/assertions.service';
import { DatabaseService } from '../database/database.service';
import type { RunHistoryPage, RunRecord, RunTriggerType } from './run.types';
import type { HistoryQueryDto } from './dto/history-query.dto';

@Injectable()
export class RunsService {
  constructor(
    private readonly endpoints: EndpointsService,
    private readonly execution: ExecutionService,
    private readonly config: ConfigService,
    private readonly assertions: AssertionsService,
    private readonly database: DatabaseService,
  ) {}

  async runEndpoint(endpointId: string): Promise<ExecutionResult> {
    return this.runEndpointForTrigger(endpointId, 'manual');
  }

  async runEndpointForTrigger(
    endpointId: string,
    triggerType: RunTriggerType,
  ): Promise<ExecutionResult> {
    const endpoint = await this.endpoints.findOne(endpointId);
    const allowPrivateTargets =
      this.config.get<string>('PINGWISE_ALLOW_PRIVATE_TARGETS', 'false').toLowerCase() === 'true';

    const execution = await this.execution.execute({
      name: endpoint.name,
      method: endpoint.method,
      url: endpoint.url,
      headers: endpoint.headers,
      body: endpoint.body,
      timeoutMs: endpoint.timeout_ms,
      responseSizeLimitBytes: endpoint.response_size_limit_bytes,
      allowPrivateTargets,
    });
    const assertion = await this.assertions.findByEndpoint(endpointId);
    const assertionResults = this.assertions.evaluate(assertion, execution);
    const result: ExecutionResult = {
      ...execution,
      passed: assertionResults.every((result) => result.passed),
      assertionResults,
    };
    await this.saveRun(endpointId, result, triggerType);
    return result;
  }

  async saveRun(
    endpointId: string,
    result: ExecutionResult,
    triggerType: RunTriggerType,
  ): Promise<void> {
    const { error } = await this.database.getClient().from('runs').insert({
      endpoint_id: endpointId,
      environment_id: null,
      status_code: result.statusCode,
      response_time_ms: result.responseTimeMs,
      response_body: result.body,
      passed: result.passed,
      trigger_type: triggerType,
      error_message: result.error,
    });
    if (error) {
      throw new ServiceUnavailableException('Could not save run history');
    }
  }

  async history(endpointId: string, query: HistoryQueryDto): Promise<RunHistoryPage> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    let request = this.database
      .getClient()
      .from('runs')
      .select('*', { count: 'exact' })
      .eq('endpoint_id', endpointId);

    if (query.from) request = request.gte('created_at', query.from);
    if (query.to) request = request.lte('created_at', query.to);
    if (query.status === 'pass') request = request.eq('passed', true);
    if (query.status === 'fail') request = request.eq('passed', false);
    if (query.status === 'failed') request = request.is('status_code', null);
    if (query.status === '2xx') request = request.gte('status_code', 200).lte('status_code', 299);
    if (query.status === '3xx') request = request.gte('status_code', 300).lte('status_code', 399);
    if (query.status === '4xx') request = request.gte('status_code', 400).lte('status_code', 499);
    if (query.status === '5xx') request = request.gte('status_code', 500).lte('status_code', 599);

    const from = (page - 1) * pageSize;
    const { data, count, error } = await request
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) {
      throw new ServiceUnavailableException('Could not load run history');
    }
    const total = count ?? 0;
    return {
      items: (data as RunRecord[] | null) ?? [],
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };
  }
}
