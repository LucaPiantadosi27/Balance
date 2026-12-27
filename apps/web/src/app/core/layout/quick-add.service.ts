import { Injectable, signal } from '@angular/core';
import { TransactionType } from '@balance/shared';

export interface QuickAddPreset {
  type?: TransactionType;
}

@Injectable({ providedIn: 'root' })
export class QuickAddService {
  private readonly openSignal = signal(false);
  private readonly presetSignal = signal<QuickAddPreset>({});

  readonly isOpen = this.openSignal.asReadonly();
  readonly preset = this.presetSignal.asReadonly();

  open(preset: QuickAddPreset = {}): void {
    this.presetSignal.set(preset);
    this.openSignal.set(true);
  }

  close(): void {
    this.openSignal.set(false);
    this.presetSignal.set({});
  }

  toggle(): void {
    if (this.openSignal()) {
      this.close();
      return;
    }
    this.open();
  }
}
