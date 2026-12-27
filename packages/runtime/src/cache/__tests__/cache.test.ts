import Redis from "ioredis";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RedisCache } from "../cache";

describe("RedisCache", () => {
  let cache: RedisCache;
  let connection: Redis;

  beforeEach(() => {
    connection = new Redis({ lazyConnect: true });
    vi.spyOn(connection, "get").mockResolvedValue(null);
    vi.spyOn(connection, "set").mockResolvedValue("OK");
    vi.spyOn(connection, "del").mockResolvedValue(0);
    cache = new RedisCache(connection, { serverPrefix: "test:" });
  });

  it("reads and writes JSON values with the default TTL and key prefix", async () => {
    vi.mocked(connection.get).mockResolvedValueOnce(JSON.stringify({ enabled: true }));

    await expect(cache.get<{ enabled: boolean }>("feature")).resolves.toEqual({ enabled: true });
    await cache.set("feature", { enabled: false });

    expect(connection.get).toHaveBeenCalledWith("test:feature");
    expect(connection.set).toHaveBeenCalledWith("test:feature", JSON.stringify({ enabled: false }), "EX", 60);
  });

  it("uses a custom TTL when provided", async () => {
    await cache.set("feature", true, 30);

    expect(connection.set).toHaveBeenCalledWith("test:feature", "true", "EX", 30);
  });

  it("returns undefined for a missing or expired key without writing to Redis", async () => {
    await expect(cache.get("feature")).resolves.toBeUndefined();
    expect(connection.set).not.toHaveBeenCalled();
  });

  it("rejects invalid TTLs and reports whether a key was deleted", async () => {
    await expect(cache.set("feature", true, 0)).rejects.toThrow("Cache TTL must be a positive integer");
    vi.mocked(connection.del).mockResolvedValueOnce(1);

    await expect(cache.delete("feature")).resolves.toBe(true);
    expect(connection.del).toHaveBeenCalledWith("test:feature");
  });
});
