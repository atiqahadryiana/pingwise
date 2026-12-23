import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import { Injectable } from '@nestjs/common';
import type { ExecutionRequest, ExecutionResult, SecurityReport } from './execution.types';
import { SecurityService } from '../security/security.service';

class TargetValidationError extends Error {}

@Injectable()
export class ExecutionService {
  constructor(private readonly security: SecurityService = new SecurityService()) {}

  async execute(input: ExecutionRequest): Promise<ExecutionResult> {
    const startedAt = performance.now();
    let securityReport = await this.security.inspect({
      method: input.method,
      url: input.url,
      headers: input.headers,
      timeoutMs: input.timeoutMs,
      responseSizeLimitBytes: input.responseSizeLimitBytes,
      allowPrivateTargets: input.allowPrivateTargets,
    });

    try {
      const url = await this.validateTarget(input.url, input.allowPrivateTargets);
      const result = await this.sendRequest(url, input);
      securityReport = this.security.addRedirectFinding(securityReport, result.redirectUrl);
      const responseTimeMs = Math.round(performance.now() - startedAt);
      const statusCode = result.statusCode;
      const statusLabel =
        statusCode === null
          ? 'Failed'
          : statusCode >= 200 && statusCode < 300
            ? 'Success'
            : statusCode >= 300 && statusCode < 400
              ? 'Redirect'
              : statusCode >= 400 && statusCode < 500
                ? 'Client Error'
                : 'Server Error';

      return {
        statusCode,
        statusLabel,
        responseTimeMs,
        body: result.body,
        formattedBody: this.formatBody(result.body, result.contentType),
        contentType: result.contentType,
        isJson: this.isJson(result.body, result.contentType),
        passed: statusCode !== null && statusCode >= 200 && statusCode < 300,
        error: null,
        oversize: result.oversize,
        redirectUrl: result.redirectUrl,
        assertionResults: [],
        securityReport,
      };
    } catch (error) {
      const responseTimeMs = Math.round(performance.now() - startedAt);
      if (error instanceof TargetValidationError) {
        return this.failedResult(responseTimeMs, error.message, securityReport);
      }
      if (error instanceof Error && error.message === 'response-too-large') {
        return {
          ...this.failedResult(responseTimeMs, 'Response exceeded the configured size limit', securityReport),
          oversize: true,
        };
      }
      if (error instanceof Error && (error.name === 'AbortError' || error.message.includes('timeout'))) {
        return this.failedResult(responseTimeMs, 'Request timed out', securityReport);
      }
      if (error instanceof Error && error.message === 'unreachable') {
        return this.failedResult(responseTimeMs, 'Target is unreachable', securityReport);
      }
      return this.failedResult(
        responseTimeMs,
        error instanceof Error ? error.message : 'Request failed',
        securityReport,
      );
    }
  }

  private failedResult(
    responseTimeMs: number,
    error: string,
    securityReport: SecurityReport,
  ): ExecutionResult {
    return {
      statusCode: null,
      statusLabel: 'Failed',
      responseTimeMs,
      body: '',
      formattedBody: '',
      contentType: null,
      isJson: false,
      passed: false,
      error,
      oversize: false,
      redirectUrl: null,
      assertionResults: [],
      securityReport,
    };
  }

  private async validateTarget(rawUrl: string, allowPrivateTargets: boolean): Promise<URL> {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      throw new TargetValidationError('Invalid target URL');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new TargetValidationError('Only HTTP and HTTPS targets are allowed');
    }

    const hostname = url.hostname;
    if (this.isExplicitlyBlockedHostname(hostname)) {
      throw new TargetValidationError('Cloud metadata targets are blocked');
    }

    if (isIP(hostname)) {
      if (!allowPrivateTargets && this.isBlockedAddress(hostname)) {
        throw new TargetValidationError('Private and link-local targets are blocked');
      }
      return url;
    }

    let addresses: Array<{ address: string; family: number }>;
    try {
      addresses = await lookup(hostname, { all: true });
    } catch {
      throw new TargetValidationError('Could not resolve target host');
    }
    if (!addresses.length) {
      throw new TargetValidationError('Could not resolve target host');
    }
    if (!allowPrivateTargets && addresses.some((address) => this.isBlockedAddress(address.address))) {
      throw new TargetValidationError('Private and link-local targets are blocked');
    }
    return url;
  }

  private isExplicitlyBlockedHostname(hostname: string): boolean {
    const normalized = hostname.toLowerCase().replace(/\.$/, '');
    return (
      normalized === '169.254.169.254' ||
      normalized === 'metadata.google.internal' ||
      normalized === 'metadata.azure.internal' ||
      normalized === '100.100.100.200'
    );
  }

  private isBlockedAddress(address: string): boolean {
    const version = isIP(address);
    if (version === 4) {
      const parts = address.split('.').map((part) => Number(part));
      const [a, b] = parts;
      return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127) ||
        a >= 224 ||
        (a === 169 && b === 254)
      );
    }
    if (version === 6) {
      const normalized = address.toLowerCase();
      if (normalized.startsWith('::ffff:')) {
        const mapped = normalized.slice('::ffff:'.length);
        if (isIP(mapped) === 4) {
          return this.isBlockedAddress(mapped);
        }
      }
      return (
        normalized === '::' ||
        normalized === '::1' ||
        normalized.startsWith('fc') ||
        normalized.startsWith('fd') ||
        normalized.startsWith('fe8') ||
        normalized.startsWith('fe9') ||
        normalized.startsWith('fea') ||
        normalized.startsWith('feb')
      );
    }
    return true;
  }

  private sendRequest(
    url: URL,
    input: ExecutionRequest,
  ): Promise<{
    statusCode: number;
    body: string;
    contentType: string | null;
    oversize: boolean;
    redirectUrl: string | null;
  }> {
    return new Promise((resolve, reject) => {
      const transport = url.protocol === 'https:' ? httpsRequest : httpRequest;
      const payload =
        input.body === null || input.method === 'GET' || input.method === 'DELETE'
          ? undefined
          : JSON.stringify(input.body);
      const headers: Record<string, string> = { ...input.headers };
      if (payload !== undefined) {
        headers['Content-Type'] ??= 'application/json';
        headers['Content-Length'] = Buffer.byteLength(payload).toString();
      }
      headers['User-Agent'] ??= 'Pingwise/1.0';

      const request = transport(
        {
          protocol: url.protocol,
          hostname: url.hostname,
          port: url.port || undefined,
          path: `${url.pathname}${url.search}`,
          method: input.method,
          headers,
        },
        (response) => {
          const chunks: Buffer[] = [];
          let size = 0;
          let oversize = false;

          response.on('data', (chunk: Buffer) => {
            size += chunk.length;
            if (size > input.responseSizeLimitBytes) {
              oversize = true;
              response.destroy();
              reject(new Error('response-too-large'));
              return;
            }
            chunks.push(chunk);
          });
          response.on('end', () => {
            const statusCode = response.statusCode ?? 0;
            const contentType = response.headers['content-type']?.toString() ?? null;
            const location = response.headers.location?.toString() ?? null;
            let redirectUrl: string | null = null;
            if (statusCode >= 300 && statusCode < 400 && location) {
              try {
                redirectUrl = new URL(location, url).toString();
              } catch {
                redirectUrl = null;
              }
            }
            if (statusCode >= 300 && statusCode < 400 && redirectUrl) {
              void this.validateTarget(redirectUrl, input.allowPrivateTargets)
                .then(() => {
                  resolve({
                    statusCode,
                    body: Buffer.concat(chunks).toString('utf8'),
                    contentType,
                    oversize,
                    redirectUrl,
                  });
                })
                .catch((error: unknown) => {
                  reject(error instanceof Error ? error : new TargetValidationError('Redirect target is blocked'));
                });
              return;
            }
            resolve({
              statusCode,
              body: Buffer.concat(chunks).toString('utf8'),
              contentType,
              oversize,
              redirectUrl,
            });
          });
          response.on('error', () => reject(new Error('unreachable')));
        },
      );

      request.setTimeout(input.timeoutMs, () => {
        request.destroy(new Error('timeout'));
      });
      request.on('timeout', () => undefined);
      request.on('error', (error) => {
        const code = 'code' in error ? error.code : undefined;
        reject(code === 'ECONNREFUSED' || code === 'ENOTFOUND'
          ? new Error('unreachable')
          : error);
      });
      if (payload !== undefined) {
        request.write(payload);
      }
      request.end();
    });
  }

  private formatBody(body: string, contentType: string | null): string {
    if (!this.isJson(body, contentType)) {
      return body;
    }
    try {
      return JSON.stringify(JSON.parse(body), null, 2);
    } catch {
      return body;
    }
  }

  private isJson(body: string, contentType: string | null): boolean {
    if (contentType?.toLowerCase().includes('application/json')) {
      return true;
    }
    try {
      JSON.parse(body);
      return true;
    } catch {
      return false;
    }
  }
}
