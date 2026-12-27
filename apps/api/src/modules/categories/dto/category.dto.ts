import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryKind } from '@balance/shared';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Animali' })
  name!: string;

  @ApiProperty({ enum: CategoryKind, example: CategoryKind.EXPENSE })
  kind!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentId?: string | null;

  @ApiPropertyOptional({ example: 'paw-print' })
  icon?: string;

  @ApiPropertyOptional({ example: '#0F766E' })
  color?: string;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional()
  name?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentId?: string | null;

  @ApiPropertyOptional()
  icon?: string;

  @ApiPropertyOptional()
  color?: string;

  @ApiPropertyOptional()
  isArchived?: boolean;
}

export class CategoryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: CategoryKind })
  kind!: string;

  @ApiProperty()
  icon!: string;

  @ApiProperty()
  color!: string;

  @ApiProperty()
  isArchived!: boolean;
}
