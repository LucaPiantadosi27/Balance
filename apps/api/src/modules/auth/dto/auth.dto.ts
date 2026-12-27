import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'luca@balance.local' })
  email!: string;

  @ApiProperty({ example: 'Password123!', minLength: 8 })
  password!: string;

  @ApiProperty({ example: 'Luca' })
  name!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'luca@balance.local' })
  email!: string;

  @ApiProperty({ example: 'Password123!' })
  password!: string;
}

export class UserProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'luca@balance.local' })
  email!: string;

  @ApiProperty({ example: 'Luca' })
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class AuthSessionDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;
}
