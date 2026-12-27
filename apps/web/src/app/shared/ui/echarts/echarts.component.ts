import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { ThemeService } from '../../../core/theme/theme.service';

echarts.use([
  PieChart,
  BarChart,
  LineChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
]);

export type BalanceChartOption = EChartsCoreOption;

@Component({
  selector: 'balance-echarts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #host
      class="h-64 w-full"
      role="img"
      [attr.aria-label]="ariaLabel()"
    ></div>
  `,
})
export class EchartsComponent implements AfterViewInit, OnDestroy {
  readonly option = input.required<BalanceChartOption>();
  readonly ariaLabel = input('Grafico');

  private readonly theme = inject(ThemeService);
  private readonly host = viewChild<ElementRef<HTMLDivElement>>('host');
  private chart: EChartsType | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private viewReady = false;

  constructor() {
    effect(() => {
      this.option();
      this.theme.theme();
      if (this.viewReady) {
        this.render();
      }
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.render();
    const element = this.host()?.nativeElement;
    if (element && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
      this.resizeObserver.observe(element);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.chart?.dispose();
    this.chart = null;
  }

  private render(): void {
    const element = this.host()?.nativeElement;
    if (!element) {
      return;
    }

    try {
      if (!this.chart) {
        this.chart = echarts.init(element, undefined, { renderer: 'canvas' });
      }
      const reduceMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.chart.setOption(
        {
          animation: !reduceMotion,
          backgroundColor: 'transparent',
          textStyle: { color: readCssToken('--text-primary') },
          ...this.option(),
        },
        { notMerge: true },
      );
    } catch {
      // Canvas may be unavailable in unit tests; the surrounding page still works.
    }
  }
}

export function readCssToken(name: string, fallback = '#0f172a'): string {
  if (typeof document === 'undefined') {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
