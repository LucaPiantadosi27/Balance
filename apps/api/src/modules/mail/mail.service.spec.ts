import { createTransport } from 'nodemailer';
import { MailService } from './mail.service.js';

vi.mock('nodemailer', () => ({
  createTransport: vi.fn(),
}));

describe('MailService', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.mocked(createTransport).mockReset();
  });

  it('skips sending when SMTP_HOST is not configured', async () => {
    delete process.env.SMTP_HOST;
    const service = new MailService();

    await service.sendWorkspaceInvitation({
      to: 'guest@balance.local',
      workspaceName: 'Casa',
      role: 'MEMBER',
      inviteUrl: 'http://localhost:4200/invite/token-1',
    });

    expect(createTransport).not.toHaveBeenCalled();
  });

  it('sends an Italian invitation email through SMTP', async () => {
    process.env.SMTP_HOST = 'localhost';
    process.env.SMTP_PORT = '1025';
    process.env.SMTP_FROM = 'noreply@balance.local';
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const sendMail = vi.fn().mockResolvedValue({ messageId: 'msg-1' });
    vi.mocked(createTransport).mockReturnValue({ sendMail } as never);

    const service = new MailService();
    await service.sendWorkspaceInvitation({
      to: 'guest@balance.local',
      workspaceName: 'Casa',
      role: 'MEMBER',
      inviterName: 'Luca',
      inviteUrl: 'http://localhost:4200/invite/token-1',
    });

    expect(createTransport).toHaveBeenCalledWith({
      host: 'localhost',
      port: 1025,
      secure: false,
      auth: undefined,
    });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'noreply@balance.local',
        to: 'guest@balance.local',
        subject: 'Invito a Casa',
        text: expect.stringContaining('Luca ti ha invitato'),
        html: expect.stringContaining('http://localhost:4200/invite/token-1'),
      }),
    );
    expect(sendMail.mock.calls[0]?.[0].text).toContain('ruolo Membro');
  });

  it('does not throw when SMTP sending fails', async () => {
    process.env.SMTP_HOST = 'localhost';
    const sendMail = vi.fn().mockRejectedValue(new Error('connection refused'));
    vi.mocked(createTransport).mockReturnValue({ sendMail } as never);

    const service = new MailService();

    await expect(
      service.sendWorkspaceInvitation({
        to: 'guest@balance.local',
        workspaceName: 'Casa',
        role: 'VIEWER',
        inviteUrl: 'http://localhost:4200/invite/token-1',
      }),
    ).resolves.toBeUndefined();
  });
});
