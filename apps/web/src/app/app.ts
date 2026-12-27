import { Component, signal } from '@angular/core';
import { APP_NAME, DEFAULT_CURRENCY } from '@balance/shared';

@Component({
  selector: 'balance-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal(APP_NAME);
  protected readonly currency = signal(DEFAULT_CURRENCY);
}
