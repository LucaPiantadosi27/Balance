import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CategoryKind } from '@balance/shared';
import { Observable, map } from 'rxjs';
import { unwrapList } from '../api/api';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import {
  CategoryDto,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  normalizeCategory,
} from './category.models';

@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private readonly http = inject(HttpClient);

  list(
    workspaceId: string,
    options: { kind?: CategoryKind; includeArchived?: boolean } = {},
  ): Observable<CategoryDto[]> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'categories'), {
        params: compactParams({
          kind: options.kind,
          includeArchived: options.includeArchived ?? false,
        }),
        withCredentials: true,
      })
      .pipe(
        map((body) =>
          unwrapList<unknown>(body, ['items', 'data', 'categories'])
            .map((item) => normalizeCategory(item))
            .filter((item): item is CategoryDto => item !== null),
        ),
      );
  }

  create(workspaceId: string, payload: CreateCategoryRequest): Observable<CategoryDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'categories'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const category = normalizeCategory(body);
          if (!category) {
            throw new Error('Category response is invalid');
          }
          return category;
        }),
      );
  }

  update(
    workspaceId: string,
    categoryId: string,
    payload: UpdateCategoryRequest,
  ): Observable<CategoryDto> {
    return this.http
      .patch<unknown>(workspaceResourceUrl(workspaceId, `categories/${categoryId}`), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const category = normalizeCategory(body);
          if (!category) {
            throw new Error('Category response is invalid');
          }
          return category;
        }),
      );
  }

  delete(workspaceId: string, categoryId: string): Observable<void> {
    return this.http.delete<void>(workspaceResourceUrl(workspaceId, `categories/${categoryId}`), {
      withCredentials: true,
    });
  }
}
