import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TransactionType, WorkspaceType, formatCents } from '@balance/shared';
import { TRANSACTION_TYPE_LABELS } from '../../core/labels/italian';
import {
  DASHBOARD_PERIOD_LABELS,
  DashboardPeriod,
} from '../../core/dashboard/dashboard.period';
import { DashboardStore } from '../../core/dashboard/dashboard.store';
import { SharedStore } from '../../core/shared/shared.store';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import { UpcomingPreviewComponent } from './upcoming-preview.component';
import { AmountDisplayComponent } from '../../shared/ui/amount-display/amount-display.component';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';
import { SkeletonLoaderComponent } from '../../shared/ui/skeleton-loader/skeleton-loader.component';
import {
  EchartsComponent,
  readCssToken,
  type BalanceChartOption,
} from '../../shared/ui/echarts/echarts.component';

@Component({
  selector: 'balance-dashboard-page',
  imports: [
    PageHeaderComponent,
    CardComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonLoaderComponent,
    AmountDisplayComponent,
    BadgeComponent,
    EchartsComponent,
    UpcomingPreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Dashboard"
      eyebrow="Panoramica"
      description="Saldo, entrate, uscite e andamento dello spazio attivo."
    />

    <div class="mb-6 flex flex-wrap gap-2" role="group" aria-label="Periodo della dashboard">
      @for (period of periods; track period) {
        <button
          type="button"
          class="touch-target rounded-xl border px-3 text-sm font-semibold"
          [class.border-[var(--color-accent)]]="store.period() === period"
          [class.bg-[var(--color-accent-soft)]]="store.period() === period"
          [class.border-[var(--border-subtle)]]="store.period() !== period"
          [attr.aria-pressed]="store.period() === period"
          (click)="store.setPeriod(period)"
        >
          {{ periodLabel(period) }}
        </button>
      }
    </div>

    @if (store.loading()) {
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        @for (card of [1, 2, 3, 4]; track card) {
          <balance-card>
            <balance-skeleton-loader [rows]="2" label="Caricamento indicatori" />
          </balance-card>
        }
      </div>
    } @else if (store.error()) {
      <balance-error-state
        title="Dashboard non disponibile"
        [message]="store.error() ?? ''"
        (retry)="store.load()"
      />
    } @else if (!store.dashboard()) {
      <balance-empty-state
        title="Nessun dato da mostrare"
        description="Seleziona uno spazio di lavoro per vedere KPI e grafici."
      />
    } @else {
      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Entrate</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.kpis()?.incomeCents ?? 0"
              [currency]="currency()"
              kind="INCOME"
            />
          </div>
        </balance-card>
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Uscite</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.kpis()?.expenseCents ?? 0"
              [currency]="currency()"
              kind="EXPENSE"
            />
          </div>
        </balance-card>
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Saldo netto</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.kpis()?.savingsCents ?? 0"
              [currency]="currency()"
              kind="BALANCE"
            />
          </div>
        </balance-card>
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Liquidità totale</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.kpis()?.totalBalanceCents ?? 0"
              [currency]="currency()"
              kind="BALANCE"
            />
          </div>
        </balance-card>
      </div>

      @if (isEmptyPeriod()) {
        <balance-empty-state
          title="Nessun movimento nel periodo"
          description="Cambia periodo o registra una nuova spesa per vedere i grafici."
        />
      } @else {
        <div class="mb-6 grid gap-4 xl:grid-cols-3">
          <balance-card>
            <h2 class="mb-3 text-base font-semibold">Spese per categoria</h2>
            <balance-echarts [option]="donutOption()" ariaLabel="Grafico a ciambella delle spese per categoria" />
          </balance-card>
          <balance-card>
            <h2 class="mb-3 text-base font-semibold">Entrate vs uscite</h2>
            <balance-echarts [option]="barOption()" ariaLabel="Grafico a barre di entrate e uscite" />
          </balance-card>
          <balance-card>
            <h2 class="mb-3 text-base font-semibold">Andamento nel periodo</h2>
            <balance-echarts [option]="lineOption()" ariaLabel="Grafico lineare di spese e saldo" />
          </balance-card>
        </div>
      }

      <div class="mb-6">
        <balance-upcoming-preview />
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        @if (isShared()) {
          <balance-card>
            <h2 class="text-base font-semibold">Saldi del gruppo</h2>
            @if (shared.balances().transfers.length === 0) {
              <p class="mt-3 text-sm text-[var(--text-secondary)]">Nessun rimborso in sospeso.</p>
            } @else {
              <ul class="mt-3 flex flex-col gap-2">
                @for (transfer of shared.balances().transfers; track transfer.fromUserId + transfer.toUserId) {
                  <li class="flex items-center justify-between gap-3 text-sm">
                    <span>{{ transfer.fromUserName }} → {{ transfer.toUserName }}</span>
                    <balance-amount-display
                      [amountCents]="transfer.amountCents"
                      [currency]="shared.balances().currency"
                      kind="EXPENSE"
                    />
                  </li>
                }
              </ul>
            }
          </balance-card>
        }

        <balance-card>
          <h2 class="text-base font-semibold">Ultime transazioni</h2>
          @if ((store.dashboard()?.recentTransactions ?? []).length === 0) {
            <p class="mt-3 text-sm text-[var(--text-secondary)]">Nessuna transazione recente.</p>
          } @else {
            <ul class="mt-3 flex flex-col gap-3">
              @for (item of store.dashboard()?.recentTransactions ?? []; track item.id) {
                <li class="flex items-center justify-between gap-3">
                  <div>
                    <p class="font-medium">{{ item.description || typeLabel(item.type) }}</p>
                    <balance-badge [tone]="item.type === expenseType ? 'expense' : item.type === incomeType ? 'income' : 'transfer'">
                      {{ typeLabel(item.type) }}
                    </balance-badge>
                  </div>
                  <balance-amount-display
                    [amountCents]="item.amountCents"
                    [currency]="item.currency"
                    [kind]="item.type"
                  />
                </li>
              }
            </ul>
          }
        </balance-card>
      </div>
    }
  `,
})
export class DashboardPage {
  protected readonly store = inject(DashboardStore);
  protected readonly shared = inject(SharedStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly periods: DashboardPeriod[] = [
    'this-month',
    'last-month',
    'last-3-months',
    'this-year',
  ];
  protected readonly expenseType = TransactionType.EXPENSE;
  protected readonly incomeType = TransactionType.INCOME;

  protected readonly isShared = computed(
    () => this.workspaces.activeWorkspace()?.type === WorkspaceType.SHARED,
  );

  protected currency(): string {
    return this.store.dashboard()?.currency ?? this.workspaces.activeWorkspace()?.currency ?? 'EUR';
  }

  protected periodLabel(period: DashboardPeriod): string {
    return DASHBOARD_PERIOD_LABELS[period];
  }

  protected typeLabel(type: TransactionType): string {
    return TRANSACTION_TYPE_LABELS[type];
  }

  protected isEmptyPeriod(): boolean {
    const dashboard = this.store.dashboard();
    if (!dashboard) {
      return true;
    }
    return (
      dashboard.kpis.incomeCents === 0 &&
      dashboard.kpis.expenseCents === 0 &&
      dashboard.recentTransactions.length === 0
    );
  }

  protected donutOption(): BalanceChartOption {
    const rows = this.store.dashboard()?.expensesByCategory ?? [];
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: readCssToken('--text-secondary') } },
      series: [
        {
          type: 'pie',
          radius: ['48%', '72%'],
          data: rows.map((row) => ({
            name: row.name,
            value: row.amountCents / 100,
            itemStyle: { color: row.color },
          })),
        },
      ],
    };
  }

  protected barOption(): BalanceChartOption {
    const kpis = this.store.kpis();
    return {
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: ['Entrate', 'Uscite'],
        axisLabel: { color: readCssToken('--text-secondary') },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: readCssToken('--text-secondary'),
          formatter: (value: number) => formatCents(Math.round(value * 100), this.currency()),
        },
      },
      series: [
        {
          type: 'bar',
          data: [
            { value: (kpis?.incomeCents ?? 0) / 100, itemStyle: { color: readCssToken('--color-income') } },
            { value: (kpis?.expenseCents ?? 0) / 100, itemStyle: { color: readCssToken('--color-expense') } },
          ],
        },
      ],
    };
  }

  protected lineOption(): BalanceChartOption {
    const series = this.store.dashboard()?.cashflowSeries ?? [];
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Uscite', 'Saldo'], textStyle: { color: readCssToken('--text-secondary') } },
      xAxis: {
        type: 'category',
        data: series.map((point) => point.period),
        axisLabel: { color: readCssToken('--text-secondary') },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: readCssToken('--text-secondary') },
      },
      series: [
        {
          name: 'Uscite',
          type: 'line',
          areaStyle: { opacity: 0.18 },
          data: series.map((point) => point.expenseCents / 100),
          itemStyle: { color: readCssToken('--color-expense') },
        },
        {
          name: 'Saldo',
          type: 'line',
          data: series.map((point) => point.balanceCents / 100),
          itemStyle: { color: readCssToken('--color-accent') },
        },
      ],
    };
  }
}
