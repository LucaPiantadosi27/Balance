import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { isBullMqEnabled, redisConnectionFromUrl, SUBSCRIPTIONS_QUEUE } from './bullmq.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsProcessor } from './subscriptions.processor.js';
import { SubscriptionsScheduler } from './subscriptions.scheduler.js';
import { SubscriptionsService } from './subscriptions.service.js';

const bullMqImports = isBullMqEnabled()
  ? [
      BullModule.forRoot({
        connection: redisConnectionFromUrl(process.env.REDIS_URL ?? 'redis://localhost:6379'),
      }),
      BullModule.registerQueue({ name: SUBSCRIPTIONS_QUEUE }),
    ]
  : [];

@Module({
  imports: [AuthModule, WorkspacesModule, ...bullMqImports],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
    ...(isBullMqEnabled() ? [SubscriptionsProcessor, SubscriptionsScheduler] : []),
  ],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
