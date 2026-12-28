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
import type { ECharts, EChartsOption } from 'echarts';
import { ThemeService } from '../../../core/theme/theme.service';

export type BalanceChartOption = EChartsOption;

type EchartsModule = typeof import('echarts');

let echartsModulePromise: Promise<EchartsModule> | null = null;

export function loadEchartsModule(): Promise<EchartsModule> {
  echartsModulePromise ??= import('echarts');
  return echartsModulePromise;
}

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
  private chart: ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private viewReady = false;
  private destroyed = false;
  private renderGeneration = 0;

  constructor() {
    effect(() => {
      this.option();
      this.theme.theme();
      if (this.viewReady) {
        void this.render();
      }
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    void this.render();
    const element = this.host()?.nativeElement;
    if (element && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
      this.resizeObserver.observe(element);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.renderGeneration += 1;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.chart?.dispose();
    this.chart = null;
  }

  private async render(): Promise<void> {
    const generation = ++this.renderGeneration;
    const element = this.host()?.nativeElement;
    if (!element || this.destroyed) {
      return;
    }

    try {
      const echarts = await loadEchartsModule();
      if (this.destroyed || generation !== this.renderGeneration) {
        return;
      }

      const host = this.host()?.nativeElement;
      if (!host) {
        return;
      }

      if (!this.chart) {
        this.chart = echarts.init(host, undefined, { renderer: 'canvas' });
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
      this.chart.resize();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          if (!this.destroyed) {
            this.chart?.resize();
          }
        });
      }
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
