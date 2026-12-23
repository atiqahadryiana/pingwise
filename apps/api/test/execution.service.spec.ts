import type { AddressInfo } from 'node:net';
import { ExecutionService } from '../src/execution/execution.service';
import type { ExecutionRequest } from '../src/execution/execution.types';
import { createMockServer } from './mock-server';

describe('ExecutionService', () => {
  const server = createMockServer();
  let baseUrl: string;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  function request(path: string, overrides: Partial<ExecutionRequest> = {}): ExecutionRequest {
    return {
      name: 'Test',
      method: 'GET',
      url: `${baseUrl}${path}`,
      headers: {},
      body: null,
      timeoutMs: 500,
      responseSizeLimitBytes: 1048576,
      allowPrivateTargets: true,
      ...overrides,
    };
  }

  it('returns 200 and formatted JSON', async () => {
    const result = await new ExecutionService().execute(request('/ok'));
    expect(result.statusCode).toBe(200);
    expect(result.statusLabel).toBe('Success');
    expect(result.isJson).toBe(true);
    expect(result.passed).toBe(true);
  });

  it('returns 302 and a validated redirect URL', async () => {
    const result = await new ExecutionService().execute(request('/redirect'));
    expect(result.statusCode).toBe(302);
    expect(result.statusLabel).toBe('Redirect');
    expect(result.redirectUrl).toBe(`${baseUrl}/ok`);
  });

  it('returns 404 and 500 status responses', async () => {
    const service = new ExecutionService();
    const missing = await service.execute(request('/not-found'));
    const broken = await service.execute(request('/error'));
    expect(missing.statusCode).toBe(404);
    expect(missing.statusLabel).toBe('Client Error');
    expect(broken.statusCode).toBe(500);
    expect(broken.statusLabel).toBe('Server Error');
  });

  it('handles timeout and unreachable targets', async () => {
    const service = new ExecutionService();
    const timedOut = await service.execute(request('/slow', { timeoutMs: 50 }));
    const unreachable = await service.execute(request('/missing', {
      url: 'http://127.0.0.1:59999',
    }));
    expect(timedOut.error).toBe('Request timed out');
    expect(unreachable.statusLabel).toBe('Failed');
    expect(unreachable.error).toBe('Target is unreachable');
  });

  it('returns non-JSON text unchanged', async () => {
    const result = await new ExecutionService().execute(request('/text'));
    expect(result.statusCode).toBe(200);
    expect(result.isJson).toBe(false);
    expect(result.body).toBe('plain text');
  });

  it('rejects oversized responses', async () => {
    const result = await new ExecutionService().execute(request('/oversized', {
      responseSizeLimitBytes: 1024,
    }));
    expect(result.statusLabel).toBe('Failed');
    expect(result.oversize).toBe(true);
  });

  it('blocks private targets by default and cloud metadata redirects', async () => {
    const service = new ExecutionService();
    const privateTarget = await service.execute(request('/ok', { allowPrivateTargets: false }));
    const cloudRedirect = await service.execute(request('/redirect-cloud'));
    expect(privateTarget.error).toBe('Private and link-local targets are blocked');
    expect(cloudRedirect.statusLabel).toBe('Failed');
    expect(cloudRedirect.error).toContain('blocked');
  });
});
