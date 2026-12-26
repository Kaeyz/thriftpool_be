import type Redis from "ioredis";

const DEFAULT_TTL_SECONDS = 60;

type RedisCacheOptions = { serverPrefix: string };

export class RedisCache {
  private readonly serverPrefix: string;

  constructor(
    private readonly connection: Redis,
    { serverPrefix }: RedisCacheOptions
  ) {
    this.serverPrefix = serverPrefix;
  }

  async get<T>(key: string): Promise<T | undefined> {
    const value = await this.connection.get(this.getKey(key));
    return value === null ? undefined : (JSON.parse(value) as T);
  }

  async set<T>(key: string, value: T, ttlSeconds = DEFAULT_TTL_SECONDS): Promise<void> {
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds <= 0) {
      throw new Error("Cache TTL must be a positive integer number of seconds");
    }

    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new Error("Cache values must be JSON serializable");

    await this.connection.set(this.getKey(key), serialized, "EX", ttlSeconds);
  }

  async delete(key: string): Promise<boolean> {
    return (await this.connection.del(this.getKey(key))) > 0;
  }

  private getKey(key: string): string {
    return `${this.serverPrefix}${key}`;
  }
}
