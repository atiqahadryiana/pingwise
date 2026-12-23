import type { AddressInfo } from 'node:net';
import { createMockServer } from './mock-server';

describe('local mock server', () => {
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

  it('serves JSON and HTTP status responses', async () => {
    const okResponse = await fetch(`${baseUrl}/ok`);
    expect(okResponse.status).toBe(200);
    await expect(okResponse.json()).resolves.toEqual({ ok: true });

    const missingResponse = await fetch(`${baseUrl}/not-found`);
    expect(missingResponse.status).toBe(404);
  });
});
