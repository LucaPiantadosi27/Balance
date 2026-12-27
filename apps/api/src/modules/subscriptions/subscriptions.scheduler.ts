import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { SUBSCRIPTIONS_QUEUE } from './bullmq.js';

@Injectable()
export class SubscriptionsScheduler implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionsScheduler.name);

  constructor(@InjectQueue(SUBSCRIPTIONS_QUEUE) private readonly queue: Queue) {}

  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      'subscriptions-daily',
      { pattern: '0 6 * * *', tz: 'UTC' },
      { name: 'process-due-subscriptions', data: {} },
    );
    this.logger.log('Registered daily subscriptions BullMQ scheduler');
  }
}
