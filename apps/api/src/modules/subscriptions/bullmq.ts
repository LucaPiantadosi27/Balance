export const SUBSCRIPTIONS_QUEUE = 'subscriptions';

export function isBullMqEnabled(): boolean {
  const flag = process.env.BULLMQ_ENABLED;
  if (flag === 'false' || flag === '0') {
    return false;
  }
  if (flag === 'true' || flag === '1') {
    return Boolean(process.env.REDIS_URL);
  }
  if (process.env.NODE_ENV === 'test') {
    return false;
  }
  return Boolean(process.env.REDIS_URL);
}

export function redisConnectionFromUrl(redisUrl: string): {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  maxRetriesPerRequest: null;
} {
  const url = new URL(redisUrl);
  const dbPath = url.pathname.replace(/^\//, '');
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: dbPath ? Number(dbPath) : undefined,
    maxRetriesPerRequest: null,
  };
}
