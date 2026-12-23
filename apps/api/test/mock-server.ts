import { createServer, IncomingMessage, ServerResponse } from 'node:http';

function sendJson(response: ServerResponse, statusCode: number, body: unknown): void {
  response.writeHead(statusCode, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

export function createMockServer(): import('node:http').Server {
  return createServer((request: IncomingMessage, response: ServerResponse) => {
    const path = request.url ?? '/';

    if (path.startsWith('/rest/v1/pingwise_migrations')) {
      sendJson(response, 200, []);
      return;
    }

    if (path === '/ok') {
      sendJson(response, 200, { ok: true });
      return;
    }

    if (path === '/redirect') {
      response.writeHead(302, { Location: '/ok' });
      response.end();
      return;
    }

    if (path === '/redirect-cloud') {
      response.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
      response.end();
      return;
    }

    if (path === '/not-found') {
      sendJson(response, 404, { error: 'missing' });
      return;
    }

    if (path === '/error') {
      sendJson(response, 500, { error: 'broken' });
      return;
    }

    if (path === '/text') {
      response.writeHead(200, { 'Content-Type': 'text/plain' });
      response.end('plain text');
      return;
    }

    if (path === '/slow') {
      setTimeout(() => sendJson(response, 200, { ok: true }), 250);
      return;
    }

    if (path === '/oversized') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ data: 'x'.repeat(2_000_000) }));
      return;
    }

    sendJson(response, 404, { error: 'unknown mock route' });
  });
}

if (require.main === module) {
  const port = 4010;
  createMockServer().listen(port, '127.0.0.1', () => {
    console.log(`Pingwise mock server listening on http://127.0.0.1:${port}`);
  });
}
