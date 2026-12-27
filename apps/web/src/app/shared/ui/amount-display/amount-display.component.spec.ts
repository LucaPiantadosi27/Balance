import { TestBed } from '@angular/core/testing';
import { formatCents } from '@balance/shared';
import { AmountDisplayComponent } from './amount-display.component';

describe('AmountDisplayComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AmountDisplayComponent],
    }).compileComponents();
  });

  it('formats income with an explicit plus sign and accessible label', async () => {
    const fixture = TestBed.createComponent(AmountDisplayComponent);
    fixture.componentRef.setInput('amountCents', 12345);
    fixture.componentRef.setInput('kind', 'INCOME');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const expected = `+${formatCents(12345, 'EUR', 'it-IT')}`;
    expect(compiled.textContent).toContain(expected);
    expect(compiled.querySelector('[aria-label]')?.getAttribute('aria-label')).toContain('Entrata');
    expect(compiled.querySelector('svg')).toBeTruthy();
  });

  it('formats expenses with an explicit minus sign rather than color alone', async () => {
    const fixture = TestBed.createComponent(AmountDisplayComponent);
    fixture.componentRef.setInput('amountCents', 9900);
    fixture.componentRef.setInput('kind', 'EXPENSE');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(`−${formatCents(9900, 'EUR', 'it-IT')}`);
    expect(compiled.querySelector('[aria-label]')?.getAttribute('aria-label')).toContain('Uscita');
  });

  it('labels transfers without relying on a plus or minus sign', async () => {
    const fixture = TestBed.createComponent(AmountDisplayComponent);
    fixture.componentRef.setInput('amountCents', 5000);
    fixture.componentRef.setInput('kind', 'TRANSFER');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(formatCents(5000, 'EUR', 'it-IT'));
    expect(compiled.querySelector('[aria-label]')?.getAttribute('aria-label')).toContain(
      'Trasferimento',
    );
  });
});
