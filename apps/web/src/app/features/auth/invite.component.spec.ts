import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import {
  INVITE_ACCEPT_ERROR_ALREADY_MEMBER,
  InviteComponent,
  mapInviteAcceptError,
} from './invite.component';

describe('InviteComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InviteComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ token: 'invite-token' }),
            },
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthStore).setSession('access-token', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('maps a 409 accept failure to the Italian already-member message', () => {
    expect(
      mapInviteAcceptError({
        status: 409,
        error: { message: 'User is already a member of this workspace' },
      }),
    ).toBe(INVITE_ACCEPT_ERROR_ALREADY_MEMBER);
  });

  it('shows the Italian 409 message and a dashboard link after accept fails', async () => {
    const fixture = TestBed.createComponent(InviteComponent);
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    const request = httpMock.expectOne('/api/v1/workspaces/invitations/invite-token/accept');
    expect(request.request.method).toBe('POST');
    request.flush(
      { message: 'User is already a member of this workspace' },
      { status: 409, statusText: 'Conflict' },
    );

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(INVITE_ACCEPT_ERROR_ALREADY_MEMBER);
    expect(compiled.textContent).not.toContain('User is already a member of this workspace');
    expect(compiled.textContent).not.toContain('Riprova');

    const dashboardLink = compiled.querySelector('a[href="/dashboard"]');
    expect(dashboardLink).toBeTruthy();
    expect(dashboardLink?.textContent).toContain('Vai alla dashboard');
  });
});
