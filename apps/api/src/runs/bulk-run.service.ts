import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { EndpointsService } from '../endpoints/endpoints.service';
import type { EndpointRecord } from '../endpoints/endpoint.types';
import type { BulkRunBatch, BulkRunItem } from './bulk-run.types';
import { RunsService } from './runs.service';

@Injectable()
export class BulkRunService {
  private readonly batches = new Map<string, BulkRunBatch>();

  constructor(
    private readonly endpoints: EndpointsService,
    private readonly runs: RunsService,
  ) {}

  async start(): Promise<BulkRunBatch> {
    const endpointRecords = await this.endpoints.findAll();
    const items: BulkRunItem[] = endpointRecords.map((endpoint) => ({
      endpointId: endpoint.id,
      name: endpoint.name,
      status: 'pending',
      result: null,
    }));
    const batch: BulkRunBatch = {
      id: randomUUID(),
      status: 'running',
      total: items.length,
      completed: 0,
      progress: 0,
      passed: 0,
      failed: 0,
      items,
    };
    this.batches.set(batch.id, batch);
    if (items.length === 0) {
      batch.status = 'completed';
      batch.progress = 100;
    } else {
      void this.executeBatch(batch, endpointRecords);
    }
    return batch;
  }

  get(batchId: string): BulkRunBatch {
    const batch = this.batches.get(batchId);
    if (!batch) throw new NotFoundException('Bulk run not found');
    return batch;
  }

  private async executeBatch(
    batch: BulkRunBatch,
    endpoints: EndpointRecord[],
  ): Promise<void> {
    let nextIndex = 0;
    const workers = Array.from({ length: Math.min(3, endpoints.length) }, async () => {
      while (nextIndex < endpoints.length) {
        const index = nextIndex++;
        const endpoint = endpoints[index];
        const item = batch.items[index];
        item.status = 'running';
        try {
          const result = await this.runs.runEndpointForTrigger(endpoint.id, 'bulk');
          item.result = result;
          item.status = result.passed ? 'passed' : 'failed';
          if (result.passed) batch.passed += 1;
          else batch.failed += 1;
        } catch {
          item.status = 'failed';
          batch.failed += 1;
        } finally {
          batch.completed += 1;
          batch.progress = Math.round((batch.completed / batch.total) * 100);
        }
      }
    });
    await Promise.all(workers);
    batch.status = 'completed';
    batch.progress = 100;
  }
}
