import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import { ForecastDto, ForecastHorizon, normalizeForecast } from './forecast.models';

@Injectable({ providedIn: 'root' })
export class ForecastService {
  private readonly http = inject(HttpClient);

  getForecast(workspaceId: string, months: ForecastHorizon): Observable<ForecastDto> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'forecast'), {
        params: compactParams({ months }),
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const forecast = normalizeForecast(body, months);
          if (!forecast) {
            throw new Error('Forecast response is invalid');
          }
          return forecast;
        }),
      );
  }
}
