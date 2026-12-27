import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { BalancesController } from './balances.controller.js';
import { BalancesService } from './balances.service.js';

@Module({
  imports: [AuthModule, WorkspacesModule],
  controllers: [BalancesController],
  providers: [BalancesService],
})
export class BalancesModule {}
