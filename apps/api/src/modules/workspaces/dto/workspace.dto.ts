import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';

export class CreateWorkspaceDto {
  @ApiProperty({ example: 'Casa' })
  name!: string;

  @ApiPropertyOptional({ example: 'EUR' })
  currency?: string;

  @ApiPropertyOptional({ example: '#1D4ED8' })
  color?: string;

  @ApiPropertyOptional({ example: 'users' })
  icon?: string;
}

export class UpdateWorkspaceDto {
  @ApiPropertyOptional({ example: 'Casa condivisa' })
  name?: string;

  @ApiPropertyOptional({ example: 'EUR' })
  currency?: string;

  @ApiPropertyOptional({ example: '#1D4ED8' })
  color?: string;

  @ApiPropertyOptional({ example: 'users' })
  icon?: string;
}

export class WorkspaceSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: WorkspaceType })
  type!: string;

  @ApiProperty({ example: 'EUR' })
  currency!: string;

  @ApiProperty()
  color!: string;

  @ApiProperty()
  icon!: string;

  @ApiProperty({ enum: WorkspaceRole })
  role!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class WorkspaceMemberDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ enum: WorkspaceRole })
  role!: string;

  @ApiProperty()
  joinedAt!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;
}

export class UpdateWorkspaceMemberDto {
  @ApiProperty({ enum: WorkspaceRole })
  role!: string;
}

export class CreateInvitationDto {
  @ApiPropertyOptional({ example: 'gaia@balance.local' })
  email?: string;

  @ApiPropertyOptional({ enum: WorkspaceRole, default: WorkspaceRole.MEMBER })
  role?: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z' })
  expiresAt?: string;
}

export class InvitationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiPropertyOptional({ nullable: true })
  email!: string | null;

  @ApiProperty({ enum: WorkspaceRole })
  role!: string;

  @ApiProperty()
  token!: string;

  @ApiProperty({ example: 'http://localhost:4200/invites/abc' })
  inviteUrl!: string;

  @ApiProperty()
  expiresAt!: string;

  @ApiPropertyOptional({ nullable: true })
  acceptedAt!: string | null;

  @ApiProperty()
  createdAt!: string;
}
