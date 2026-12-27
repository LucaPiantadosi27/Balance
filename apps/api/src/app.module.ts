import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BalancesModule } from './modules/balances/balances.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { BudgetsModule } from './modules/budgets/budgets.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { ForecastModule } from './modules/forecast/forecast.module.js';
import { RemindersModule } from './modules/reminders/reminders.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { TransactionsModule } from './modules/transactions/transactions.module.js';
import { WorkspacesModule } from './modules/workspaces/workspaces.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    WorkspacesModule,
    AccountsModule,
    CategoriesModule,
    TransactionsModule,
    BalancesModule,
    DashboardModule,
    SubscriptionsModule,
    RemindersModule,
    BudgetsModule,
    ForecastModule,
  ],
})
export class AppModule {}
