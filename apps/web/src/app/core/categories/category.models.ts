import { CategoryKind } from '@balance/shared';
import { asRecord, readBoolean, readNullableString, readString } from '../api/workspace-api';

export interface CategoryDto {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  isArchived: boolean;
}

export interface CreateCategoryRequest {
  name: string;
  kind: CategoryKind;
  parentId?: string | null;
  icon?: string;
  color?: string;
}

export interface UpdateCategoryRequest {
  name?: string;
  parentId?: string | null;
  icon?: string;
  color?: string;
  isArchived?: boolean;
}

export function normalizeCategory(payload: unknown): CategoryDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const name = readString(record, 'name');
  const kind = readString(record, 'kind');
  if (!id || !name || (kind !== CategoryKind.EXPENSE && kind !== CategoryKind.INCOME)) {
    return null;
  }

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    parentId: readNullableString(record, 'parentId'),
    name,
    kind,
    icon: readString(record, 'icon') ?? 'ellipsis',
    color: readString(record, 'color') ?? '#64748B',
    isArchived: readBoolean(record, 'isArchived'),
  };
}
