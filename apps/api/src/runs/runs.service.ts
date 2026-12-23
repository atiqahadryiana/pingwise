import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EndpointsService } from '../endpoints/endpoints.service';
import { ExecutionService } from '../execution/execution.service';
import type { ExecutionResult } from '../execution/execution.types';

@Injectable()
export class RunsService {
  constructor(
    private readonly endpoints: EndpointsService,
    private readonly execution: ExecutionService,
    private readonly config: ConfigService,
  ) {}

  async runEndpoint(endpointId: string): Promise<ExecutionResult> {
    const endpoint = await this.endpoints.findOne(endpointId);
    const allowPrivateTargets =
      this.config.get<string>('PINGWISE_ALLOW_PRIVATE_TARGETS', 'false').toLowerCase() === 'true';

    return this.execution.execute({
      name: endpoint.name,
      method: endpoint.method,
      url: endpoint.url,
      headers: endpoint.headers,
      body: endpoint.body,
      timeoutMs: endpoint.timeout_ms,
      responseSizeLimitBytes: endpoint.response_size_limit_bytes,
      allowPrivateTargets,
    });
  }
}
