import { Controller, Param, Post } from '@nestjs/common';
import { EndpointsService } from '../endpoints/endpoints.service';
import type { SecurityCheckResult } from './security.types';
import { SecurityService } from './security.service';

@Controller('endpoints')
export class SecurityController {
  constructor(
    private readonly endpoints: EndpointsService,
    private readonly security: SecurityService,
  ) {}

  @Post(':id/security-check')
  async check(@Param('id') id: string): Promise<SecurityCheckResult> {
    const endpoint = await this.endpoints.findOne(id);
    const report = await this.security.inspect({
      method: endpoint.method,
      url: endpoint.url,
      headers: endpoint.headers,
      timeoutMs: endpoint.timeout_ms,
      responseSizeLimitBytes: endpoint.response_size_limit_bytes,
      allowPrivateTargets: process.env.PINGWISE_ALLOW_PRIVATE_TARGETS?.toLowerCase() === 'true',
    });
    return { report };
  }
}
