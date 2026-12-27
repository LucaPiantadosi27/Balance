import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { ForecastController } from './forecast.controller.js';
import { ForecastService } from './forecast.service.js';

@Module({
  imports: [AuthModule, WorkspacesModule, AccountsModule],
  controllers: [ForecastController],
  providers: [ForecastService],
})
export class ForecastModule {}
