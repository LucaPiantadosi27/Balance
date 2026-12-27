import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { BigIntSerializerInterceptor } from '../interceptors/bigint-serializer.interceptor.js';

export function configureApp(app: INestApplication): void {
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:4200';

  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.enableCors({ origin: corsOrigin, credentials: true });
  app.useGlobalInterceptors(new BigIntSerializerInterceptor());
}
