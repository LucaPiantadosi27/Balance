import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from '../../core/theme/theme.service';
import { BalanceLogoComponent } from './balance-logo.component';

describe('BalanceLogoComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');

    await TestBed.configureTestingModule({
      imports: [BalanceLogoComponent],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('uses the light full logo on the light theme', async () => {
    TestBed.inject(ThemeService).setTheme('light');
    const fixture = TestBed.createComponent(BalanceLogoComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/logo-full-light.png');
    expect(img.getAttribute('alt')).toBe('Balance');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.classList.contains('object-contain')).toBe(true);
    expect(img.style.height).toBe('34px');
    expect(img.style.width).toBe('auto');
  });

  it('switches the full logo source when the dark theme is active', async () => {
    const theme = TestBed.inject(ThemeService);
    theme.setTheme('light');

    const fixture = TestBed.createComponent(BalanceLogoComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/logo-full-light.png');

    theme.setTheme('dark');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(img.getAttribute('src')).toBe('/logo-full-dark.png');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('renders the square icon mark for the icon variant', async () => {
    TestBed.inject(ThemeService).setTheme('dark');
    const fixture = TestBed.createComponent(BalanceLogoComponent);
    fixture.componentRef.setInput('variant', 'icon');
    fixture.componentRef.setInput('size', 'sm');
    fixture.detectChanges();
    await fixture.whenStable();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/logo-icon.png');
    expect(img.style.height).toBe('28px');
    expect(img.style.width).toBe('28px');
  });
});
