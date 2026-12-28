import { Injectable, Logger } from '@nestjs/common';
import { WorkspaceRole } from '@balance/shared';
import { createTransport, type Transporter } from 'nodemailer';

const DEFAULT_SMTP_PORT = 1025;
const DEFAULT_SMTP_FROM = 'noreply@balance.local';

const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  [WorkspaceRole.OWNER]: 'Titolare',
  [WorkspaceRole.ADMIN]: 'Amministratore',
  [WorkspaceRole.MEMBER]: 'Membro',
  [WorkspaceRole.VIEWER]: 'Visualizzatore',
};

export interface WorkspaceInvitationEmail {
  to: string;
  workspaceName: string;
  role: string;
  inviterName?: string | null;
  inviteUrl: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendWorkspaceInvitation(input: WorkspaceInvitationEmail): Promise<void> {
    const host = process.env.SMTP_HOST?.trim();
    if (!host) {
      this.logger.warn(
        'SMTP_HOST is not configured; skipping workspace invitation email',
      );
      return;
    }

    try {
      const transporter = this.createTransporter(host);
      const roleLabel = this.roleLabel(input.role);
      const inviterName = input.inviterName?.trim();
      const intro = inviterName
        ? `${inviterName} ti ha invitato a unirti al workspace "${input.workspaceName}" con il ruolo ${roleLabel}.`
        : `Sei stato invitato a unirti al workspace "${input.workspaceName}" con il ruolo ${roleLabel}.`;

      await transporter.sendMail({
        from: process.env.SMTP_FROM?.trim() || DEFAULT_SMTP_FROM,
        to: input.to,
        subject: `Invito a ${input.workspaceName}`,
        text: [
          'Ciao,',
          '',
          intro,
          '',
          'Apri questo link per accettare l\'invito:',
          input.inviteUrl,
          '',
          'Se non ti aspettavi questo invito, puoi ignorare questa email.',
        ].join('\n'),
        html: this.invitationHtml({
          intro,
          inviteUrl: input.inviteUrl,
        }),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to send workspace invitation email: ${detail}`);
    }
  }

  private createTransporter(host: string): Transporter {
    const port = Number(process.env.SMTP_PORT ?? DEFAULT_SMTP_PORT);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS ?? '';

    return createTransport({
      host,
      port: Number.isFinite(port) ? port : DEFAULT_SMTP_PORT,
      secure: port === 465,
      auth: user ? { user, pass } : undefined,
    });
  }

  private roleLabel(role: string): string {
    if (role in WORKSPACE_ROLE_LABELS) {
      return WORKSPACE_ROLE_LABELS[role as WorkspaceRole];
    }
    return role;
  }

  private invitationHtml(input: { intro: string; inviteUrl: string }): string {
    const intro = escapeHtml(input.intro);
    const inviteUrl = escapeHtml(input.inviteUrl);

    return [
      '<p>Ciao,</p>',
      `<p>${intro}</p>`,
      `<p><a href="${inviteUrl}">Accetta l'invito</a></p>`,
      `<p>Se il pulsante non funziona, copia questo link nel browser:<br>${inviteUrl}</p>`,
      '<p>Se non ti aspettavi questo invito, puoi ignorare questa email.</p>',
    ].join('');
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
