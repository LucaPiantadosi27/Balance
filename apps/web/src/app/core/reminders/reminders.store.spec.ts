import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReminderPriority, WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { RemindersStore } from './reminders.store';

describe('RemindersStore', () => {
  let store: RemindersStore;
  let workspaces: WorkspaceStore;
  let httpMock: HttpTestingController;

  const personal = {
    id: 'ws-personal',
    name: 'Personale',
    type: WorkspaceType.PERSONAL,
    currency: 'EUR',
    color: '#0f766e',
    icon: 'home',
    role: WorkspaceRole.OWNER,
  };

  const openReminder = {
    id: 'rem-1',
    workspaceId: 'ws-personal',
    title: 'Bolletta luce',
    description: 'Pagare entro fine mese',
    dueAt: '2026-12-30T09:00:00.000Z',
    priority: ReminderPriority.HIGH,
    amountCents: 8450,
    assignedToUserId: null,
    recurrenceRule: null,
    remindBeforeMinutes: 60,
    completedAt: null,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    workspaces = TestBed.inject(WorkspaceStore);
    store = TestBed.inject(RemindersStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  async function activate(): Promise<void> {
    const pending = firstValueFrom(workspaces.load());
    httpMock.expectOne('/api/v1/workspaces').flush([personal]);
    await pending;
    TestBed.flushEffects();
  }

  it('loads reminders with the default ALL status filter', async () => {
    await activate();
    const request = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/reminders' && req.params.get('status') === 'ALL',
    );
    request.flush([openReminder]);

    expect(store.items()).toHaveLength(1);
    expect(store.upcoming()[0]?.title).toBe('Bolletta luce');
  });

  it('reloads when status and priority filters change', async () => {
    await activate();
    httpMock
      .expectOne(
        (req) =>
          req.url === '/api/v1/workspaces/ws-personal/reminders' && req.params.get('status') === 'ALL',
      )
      .flush([openReminder]);

    store.setFilters({ status: 'OPEN', priority: ReminderPriority.HIGH });
    const filtered = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/reminders' &&
        req.params.get('status') === 'OPEN' &&
        req.params.get('priority') === 'HIGH',
    );
    filtered.flush([openReminder]);
    expect(store.filters().status).toBe('OPEN');
    expect(store.filters().priority).toBe(ReminderPriority.HIGH);
  });

  it('toggles completion through POST /complete and refreshes', async () => {
    await activate();
    httpMock
      .expectOne(
        (req) =>
          req.url === '/api/v1/workspaces/ws-personal/reminders' && req.params.get('status') === 'ALL',
      )
      .flush([openReminder]);

    const pending = firstValueFrom(store.complete('rem-1', true));
    const complete = httpMock.expectOne('/api/v1/workspaces/ws-personal/reminders/rem-1/complete');
    expect(complete.request.method).toBe('POST');
    expect(complete.request.body).toEqual({ completed: true });
    complete.flush({ ...openReminder, completedAt: '2026-12-27T10:00:00.000Z' });

    httpMock
      .expectOne(
        (req) =>
          req.url === '/api/v1/workspaces/ws-personal/reminders' && req.params.get('status') === 'ALL',
      )
      .flush([{ ...openReminder, completedAt: '2026-12-27T10:00:00.000Z' }]);

    const updated = await pending;
    expect(updated.completedAt).toBe('2026-12-27T10:00:00.000Z');
    expect(store.completed()).toHaveLength(1);
  });
});
