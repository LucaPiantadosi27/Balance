import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../core/auth/auth.store';
import { ShellLayoutComponent } from './shell-layout.component';

describe('ShellLayoutComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShellLayoutComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    TestBed.inject(AuthStore).setSession('token', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });
  });

  it('renders brand, workspace switcher, navigation and quick add action', async () => {
    const fixture = TestBed.createComponent(ShellLayoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const logos = compiled.querySelectorAll('app-balance-logo img');
    expect(logos.length).toBeGreaterThan(0);
    expect(compiled.querySelector('img[alt="Balance"]')).toBeTruthy();
    expect(compiled.querySelector('a[href="/dashboard"] app-balance-logo')).toBeTruthy();
    expect(compiled.textContent).toContain('Dashboard');
    expect(compiled.textContent).toContain('Transazioni');
    expect(compiled.textContent).toContain('Spese condivise');
    expect(compiled.textContent).toContain('Conti');
    expect(compiled.textContent).toContain('Abbonamenti');
    expect(compiled.textContent).toContain('Scadenze');
    expect(compiled.textContent).toContain('Budget');
    expect(compiled.textContent).toContain('Previsioni');
    expect(compiled.textContent).toContain('Impostazioni');
    expect(compiled.textContent).toContain('Altro');
    expect(compiled.textContent).toContain('+ Nuova spesa');
    expect(compiled.querySelector('balance-workspace-switcher')).toBeTruthy();
  });
});
