import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { SUBSCRIPTIONS_QUEUE } from './bullmq.js';
import { SubscriptionsService } from './subscriptions.service.js';

@Processor(SUBSCRIPTIONS_QUEUE)
export class SubscriptionsProcessor extends WorkerHost {
  private readonly logger = new Logger(SubscriptionsProcessor.name);

  constructor(private readonly subscriptionsService: SubscriptionsService) {
    super();
  }

  async process(job: Job): Promise<{ processed: number }> {
    this.logger.log(`Processing due subscriptions from job ${job.id ?? 'unknown'}`);
    return this.subscriptionsService.processDueSubscriptions();
  }
}
