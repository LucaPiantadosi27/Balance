import { TestBed } from '@angular/core/testing';
import { ThemeService } from '../../../core/theme/theme.service';
import { EchartsComponent, loadEchartsModule, readCssToken } from './echarts.component';

describe('EchartsComponent', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(async () => {
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes('prefers-reduced-motion: reduce') ? false : false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;

    await TestBed.configureTestingModule({
      imports: [EchartsComponent],
    }).compileComponents();
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('renders an accessible chart host', async () => {
    const fixture = TestBed.createComponent(EchartsComponent);
    fixture.componentRef.setInput('option', { series: [] });
    fixture.componentRef.setInput('ariaLabel', 'Grafico di prova');
    fixture.detectChanges();
    await fixture.whenStable();

    const host = (fixture.nativeElement as HTMLElement).querySelector('[role="img"]');
    expect(host).toBeTruthy();
    expect(host?.getAttribute('aria-label')).toBe('Grafico di prova');
  });

  it('loads the echarts module once and reuses the cached promise', async () => {
    const first = loadEchartsModule();
    const second = loadEchartsModule();
    expect(second).toBe(first);
    await expect(first).resolves.toBeTruthy();
  });

  it('does not throw when destroyed before the dynamic import resolves', async () => {
    const fixture = TestBed.createComponent(EchartsComponent);
    fixture.componentRef.setInput('option', { series: [{ type: 'bar', data: [1, 2] }] });
    fixture.detectChanges();
    fixture.destroy();
    await expect(loadEchartsModule()).resolves.toBeTruthy();
    await fixture.whenStable();
  });

  it('re-renders when the theme changes', async () => {
    const fixture = TestBed.createComponent(EchartsComponent);
    fixture.componentRef.setInput('option', { series: [] });
    fixture.detectChanges();
    await fixture.whenStable();

    TestBed.inject(ThemeService).setTheme('dark');
    fixture.detectChanges();
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="img"]')).toBeTruthy();
  });

  it('honors prefers-reduced-motion without throwing', async () => {
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;

    const fixture = TestBed.createComponent(EchartsComponent);
    fixture.componentRef.setInput('option', { series: [] });
    fixture.detectChanges();
    await fixture.whenStable();
    await loadEchartsModule();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="img"]')).toBeTruthy();
  });

  it('reads CSS tokens with a fallback', () => {
    expect(readCssToken('--missing-token', '#123456')).toBe('#123456');
  });
});
