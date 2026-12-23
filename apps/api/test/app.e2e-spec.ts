import { INestApplication, NotFoundException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppController } from '../src/app.controller';
import { DatabaseService } from '../src/database/database.service';
import { EndpointsController } from '../src/endpoints/endpoints.controller';
import { EndpointsService } from '../src/endpoints/endpoints.service';
import type { EndpointRecord } from '../src/endpoints/endpoint.types';
import type { CreateEndpointDto } from '../src/endpoints/dto/create-endpoint.dto';
import type { UpdateEndpointDto } from '../src/endpoints/dto/update-endpoint.dto';

describe('Phase 0 app (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    let nextId = 1;
    const endpoints = new Map<string, EndpointRecord>();
    const endpointsService = {
      findAll: async (): Promise<EndpointRecord[]> => Array.from(endpoints.values()),
      findOne: async (id: string): Promise<EndpointRecord> => {
        const endpoint = endpoints.get(id);
        if (!endpoint) {
          throw new NotFoundException('Endpoint not found');
        }
        return endpoint;
      },
      create: async (dto: CreateEndpointDto): Promise<EndpointRecord> => {
        const id = String(nextId++);
        const endpoint: EndpointRecord = {
          id,
          name: dto.name,
          method: dto.method,
          url: dto.url,
          headers: dto.headers,
          body: dto.body ?? null,
          timeout_ms: 10000,
          response_size_limit_bytes: 1048576,
          webhook_url_ciphertext: null,
          webhook_url_nonce: null,
          created_at: '2026-12-23T00:00:00.000Z',
          updated_at: '2026-12-23T00:00:00.000Z',
        };
        endpoints.set(id, endpoint);
        return endpoint;
      },
      update: async (id: string, dto: UpdateEndpointDto): Promise<EndpointRecord> => {
        const existing = endpoints.get(id);
        if (!existing) {
          throw new NotFoundException('Endpoint not found');
        }
        const updated = { ...existing, ...dto };
        endpoints.set(id, updated);
        return updated;
      },
      remove: async (id: string): Promise<void> => {
        if (!endpoints.delete(id)) {
          throw new NotFoundException('Endpoint not found');
        }
      },
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AppController, EndpointsController],
      providers: [
        {
          provide: DatabaseService,
          useValue: { checkConnection: async (): Promise<void> => undefined },
        },
        { provide: EndpointsService, useValue: endpointsService },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('starts and serves the health endpoint', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200).expect({
      status: 'ok',
      service: 'pingwise-api',
    });
  });

  it('reports database connectivity', async () => {
    await request(app.getHttpServer()).get('/api/health/db').expect(200).expect({
      status: 'ok',
      database: 'connected',
    });
  });

  it('creates, lists, updates, and deletes endpoints', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/endpoints')
      .send({
        name: 'Health check',
        method: 'GET',
        url: 'https://example.com/health',
        headers: { Accept: 'application/json' },
      })
      .expect(201);

    expect(createResponse.body).toMatchObject({
      name: 'Health check',
      method: 'GET',
      url: 'https://example.com/health',
    });

    await request(app.getHttpServer())
      .get('/api/endpoints')
      .expect(200)
      .expect((response) => {
        expect(response.body).toHaveLength(1);
      });

    await request(app.getHttpServer())
      .patch(`/api/endpoints/${createResponse.body.id}`)
      .send({ name: 'Renamed health check' })
      .expect(200)
      .expect((response) => {
        expect(response.body.name).toBe('Renamed health check');
      });

    await request(app.getHttpServer())
      .delete(`/api/endpoints/${createResponse.body.id}`)
      .expect(200)
      .expect({ deleted: true });
  });

  it('rejects missing required fields', async () => {
    await request(app.getHttpServer())
      .post('/api/endpoints')
      .send({ name: 'Incomplete' })
      .expect(400);
  });

  it('rejects invalid headers and body JSON values', async () => {
    await request(app.getHttpServer())
      .post('/api/endpoints')
      .send({
        name: 'Bad headers',
        method: 'GET',
        url: 'https://example.com',
        headers: ['not', 'an', 'object'],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/endpoints')
      .send({
        name: 'Bad body',
        method: 'POST',
        url: 'https://example.com',
        headers: {},
        body: 'not an object',
      })
      .expect(400);
  });

  it('rejects malformed JSON request bodies', async () => {
    await request(app.getHttpServer())
      .post('/api/endpoints')
      .set('Content-Type', 'application/json')
      .send('{"name":')
      .expect(400);
  });

  it('returns 404 for an unknown endpoint', async () => {
    await request(app.getHttpServer())
      .get('/api/endpoints/missing')
      .expect(404);
  });
});
