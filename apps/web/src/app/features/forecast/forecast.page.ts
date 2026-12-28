import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { formatCents } from '@balance/shared';
import { ForecastHorizon } from '../../core/forecast/forecast.models';
import { ForecastStore } from '../../core/forecast/forecast.store';
import { formatItalianMonth } from '../../core/money/parse-major-amount';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import { AmountDisplayComponent } from '../../shared/ui/amount-display/amount-display.component';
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
  selector: 'balance-forecast-page',
  imports: [
    PageHeaderComponent,
    CardComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonLoaderComponent,
    AmountDisplayComponent,
    EchartsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Previsioni"
      eyebrow="Proiezione"
      description="Saldo stimato a 3, 6 o 12 mesi da saldo attuale, pianificati, abbonamenti e medie storiche."
    />

    <div class="mb-6 flex flex-wrap gap-2" role="group" aria-label="Orizzonte di previsione">
      @for (horizon of horizons; track horizon) {
        <button
          type="button"
          class="touch-target rounded-xl border px-3 text-sm font-semibold"
          [class.border-[var(--color-accent)]]="store.months() === horizon"
          [class.bg-[var(--color-accent-soft)]]="store.months() === horizon"
          [class.border-[var(--border-subtle)]]="store.months() !== horizon"
          [attr.aria-pressed]="store.months() === horizon"
          (click)="store.setMonths(horizon)"
        >
          {{ horizon }} mesi
        </button>
      }
    </div>

    @if (store.loading()) {
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        @for (card of [1, 2, 3, 4]; track card) {
          <balance-card>
            <balance-skeleton-loader [rows]="2" label="Caricamento previsioni" />
          </balance-card>
        }
      </div>
    } @else if (store.error()) {
      <balance-error-state
        title="Previsioni non disponibili"
        [message]="store.error() ?? ''"
        (retry)="store.load()"
      />
    } @else if (!store.forecast()) {
      <balance-empty-state
        title="Nessuna previsione"
        description="Seleziona uno spazio di lavoro per calcolare la proiezione."
      />
    } @else {
      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Saldo attuale</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.forecast()?.currentBalanceCents ?? 0"
              [currency]="currency()"
              kind="BALANCE"
            />
          </div>
        </balance-card>
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Media entrate variabili/mese</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.forecast()?.avgMonthlyVariableIncomeCents ?? 0"
              [currency]="currency()"
              kind="INCOME"
            />
          </div>
        </balance-card>
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Media uscite variabili/mese</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.forecast()?.avgMonthlyVariableExpenseCents ?? 0"
              [currency]="currency()"
              kind="EXPENSE"
            />
          </div>
        </balance-card>
        <balance-card>
          <p class="text-sm text-[var(--text-muted)]">Saldo stimato a fine periodo</p>
          <div class="mt-2 tabular-nums">
            <balance-amount-display
              [amountCents]="store.endingBalanceCents()"
              [currency]="currency()"
              kind="BALANCE"
            />
          </div>
        </balance-card>
      </div>

      <balance-card>
        <h2 class="mb-3 text-base font-semibold">Andamento previsto</h2>
        <balance-echarts
          [option]="chartOption()"
          ariaLabel="Grafico di saldo previsto e flussi mensili in entrata e uscita"
        />
      </balance-card>

      <div class="mt-6 overflow-x-auto">
        <table class="min-w-full border-collapse text-left text-sm">
          <caption class="mb-3 text-left text-base font-semibold">
            Dettaglio mensile
          </caption>
          <thead>
            <tr class="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th class="px-3 py-2 font-medium">Mese</th>
              <th class="px-3 py-2 font-medium">Saldo iniziale</th>
              <th class="px-3 py-2 font-medium">Entrate pianificate</th>
              <th class="px-3 py-2 font-medium">Uscite pianificate</th>
              <th class="px-3 py-2 font-medium">Abbonamenti</th>
              <th class="px-3 py-2 font-medium">Entrate variabili</th>
              <th class="px-3 py-2 font-medium">Uscite variabili</th>
              <th class="px-3 py-2 font-medium">Saldo finale</th>
            </tr>
          </thead>
          <tbody>
            @for (point of store.forecast()?.points ?? []; track point.month) {
              <tr class="border-b border-[var(--border-subtle)]">
                <td class="px-3 py-3 font-medium">{{ monthLabel(point.month) }}</td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.startingBalanceCents"
                    [currency]="currency()"
                    kind="BALANCE"
                  />
                </td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.plannedIncomeCents"
                    [currency]="currency()"
                    kind="INCOME"
                  />
                </td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.plannedExpenseCents"
                    [currency]="currency()"
                    kind="EXPENSE"
                  />
                </td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.subscriptionsCents"
                    [currency]="currency()"
                    kind="EXPENSE"
                  />
                </td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.estimatedVariableIncomeCents"
                    [currency]="currency()"
                    kind="INCOME"
                  />
                </td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.estimatedVariableExpenseCents"
                    [currency]="currency()"
                    kind="EXPENSE"
                  />
                </td>
                <td class="px-3 py-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="point.endingBalanceCents"
                    [currency]="currency()"
                    kind="BALANCE"
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ForecastPage {
  protected readonly store = inject(ForecastStore);
  private readonly workspaces = inject(WorkspaceStore);
  protected readonly horizons: ForecastHorizon[] = [3, 6, 12];

  protected readonly currency = computed(
    () => this.store.forecast()?.currency ?? this.workspaces.activeWorkspace()?.currency ?? 'EUR',
  );

  protected monthLabel(month: string): string {
    return formatItalianMonth(month);
  }

  protected chartOption(): BalanceChartOption {
    const points = this.store.forecast()?.points ?? [];
    const currency = this.currency();
    return {
      tooltip: { trigger: 'axis' },
      legend: {
        data: ['Saldo previsto', 'Entrate', 'Uscite'],
        textStyle: { color: readCssToken('--text-secondary') },
      },
      xAxis: {
        type: 'category',
        data: points.map((point) => this.monthLabel(point.month)),
        axisLabel: { color: readCssToken('--text-secondary') },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: readCssToken('--text-secondary'),
          formatter: (value: number) => formatCents(Math.round(value * 100), currency),
        },
      },
      series: [
        {
          name: 'Saldo previsto',
          type: 'line',
          data: points.map((point) => point.endingBalanceCents / 100),
          itemStyle: { color: readCssToken('--color-accent') },
        },
        {
          name: 'Entrate',
          type: 'bar',
          data: points.map(
            (point) => (point.plannedIncomeCents + point.estimatedVariableIncomeCents) / 100,
          ),
          itemStyle: { color: readCssToken('--color-income') },
        },
        {
          name: 'Uscite',
          type: 'bar',
          data: points.map(
            (point) =>
              (point.plannedExpenseCents +
                point.subscriptionsCents +
                point.estimatedVariableExpenseCents) /
              100,
          ),
          itemStyle: { color: readCssToken('--color-expense') },
        },
      ],
    };
  }
}
