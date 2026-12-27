import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { RemindersController } from './reminders.controller.js';
import { RemindersService } from './reminders.service.js';

@Module({
  imports: [AuthModule, WorkspacesModule],
  controllers: [RemindersController],
  providers: [RemindersService],
})
export class RemindersModule {}
