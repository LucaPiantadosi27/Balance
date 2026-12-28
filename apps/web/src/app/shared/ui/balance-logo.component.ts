import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ThemeService } from '../../core/theme/theme.service';

export type BalanceLogoVariant = 'full' | 'icon';
export type BalanceLogoSize = 'sm' | 'md' | 'lg';

const LOGO_HEIGHT_PX: Record<BalanceLogoSize, number> = {
  sm: 28,
  md: 34,
  lg: 44,
};

@Component({
  selector: 'app-balance-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex items-center',
  },
  template: `
    <img
      [src]="src()"
      alt="Balance"
      decoding="async"
      class="object-contain"
      [style.height.px]="heightPx()"
      [style.width]="width()"
    />
  `,
})
export class BalanceLogoComponent {
  readonly variant = input<BalanceLogoVariant>('full');
  readonly size = input<BalanceLogoSize>('md');

  private readonly theme = inject(ThemeService);

  protected readonly src = computed(() => {
    if (this.variant() === 'icon') {
      return '/logo-icon.png';
    }
    return this.theme.isDark() ? '/logo-full-dark.png' : '/logo-full-light.png';
  });

  protected readonly heightPx = computed(() => LOGO_HEIGHT_PX[this.size()]);

  protected readonly width = computed(() =>
    this.variant() === 'icon' ? `${this.heightPx()}px` : 'auto',
  );
}
