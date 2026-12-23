import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EndpointsService } from '../endpoints/endpoints.service';
import { ExecutionService } from '../execution/execution.service';
import type { ExecutionResult } from '../execution/execution.types';
import { AssertionsService } from '../assertions/assertions.service';

@Injectable()
export class RunsService {
  constructor(
    private readonly endpoints: EndpointsService,
    private readonly execution: ExecutionService,
    private readonly config: ConfigService,
    private readonly assertions: AssertionsService,
  ) {}

  async runEndpoint(endpointId: string): Promise<ExecutionResult> {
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
    return {
      ...execution,
      passed: assertionResults.every((result) => result.passed),
      assertionResults,
    };
  }
}
