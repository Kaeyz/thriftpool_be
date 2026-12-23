import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppWorker } from "./index";

const mocks = vi.hoisted(() => ({
  queue: {
    on: vi.fn(),
    waitUntilReady: vi.fn().mockResolvedValue(undefined),
    add: vi.fn().mockResolvedValue(undefined),
    upsertJobScheduler: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  },
  worker: {
    on: vi.fn(),
    waitUntilReady: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  },
  connection: { on: vi.fn(), quit: vi.fn().mockResolvedValue(undefined), disconnect: vi.fn() },
  processor: undefined as ((job: { name: string; data: unknown }) => Promise<unknown>) | undefined,
}));

vi.mock("ioredis", () => ({
  default: vi.fn().mockImplementation(function () {
    return mocks.connection;
  }),
}));
vi.mock("bullmq", () => ({
  Queue: vi.fn().mockImplementation(function () {
    return mocks.queue;
  }),
  Worker: vi.fn().mockImplementation(function (_name: string, process: typeof mocks.processor) {
    mocks.processor = process;
    return mocks.worker;
  }),
}));

describe("AppWorker", () => {
  beforeEach(() => vi.clearAllMocks());

  it("runs jobs, schedules recurring work, and closes its connections", async () => {
    const process = vi.fn().mockResolvedValue("done");
    const worker = new AppWorker({ name: "test", redisUrl: "redis://localhost", process });
    await worker.init();
    expect(await mocks.processor?.({ name: "event", data: { id: 1 } })).toBe("done");
    expect(process).toHaveBeenCalledWith("event", { id: 1 });
    await worker.add("event", { id: 1 }, { delay: 10_000 });
    expect(mocks.queue.add).toHaveBeenCalledWith("event", { id: 1 }, { delay: 10_000 });
    await worker.schedule("poll", 5_000);
    expect(mocks.queue.upsertJobScheduler).toHaveBeenCalledWith(
      "poll",
      { every: 5_000 },
      expect.objectContaining({ name: "poll", opts: expect.objectContaining({ removeOnComplete: true }) })
    );
    await worker.close();
    expect(mocks.worker.close).toHaveBeenCalledOnce();
    expect(mocks.queue.close).toHaveBeenCalledOnce();
    expect(mocks.connection.quit).toHaveBeenCalledOnce();
  });

  it("propagates processor failures", async () => {
    const process = vi.fn().mockRejectedValue(new Error("job failed"));
    const worker = new AppWorker({ name: "test", redisUrl: "redis://localhost", process });
    await worker.init();
    await expect(mocks.processor?.({ name: "event", data: {} })).rejects.toThrow("job failed");
    await worker.close();
  });

  it("cleans up partially initialized resources when startup fails", async () => {
    mocks.queue.waitUntilReady.mockRejectedValueOnce(new Error("not ready"));
    const worker = new AppWorker({ name: "test", redisUrl: "redis://localhost", process: vi.fn() });
    await expect(worker.init()).rejects.toThrow("not ready");
    expect(mocks.connection.disconnect).toHaveBeenCalledOnce();
    expect(mocks.worker.close).toHaveBeenCalledWith(true);
    expect(mocks.queue.close).toHaveBeenCalledOnce();
  });

  it("closes the Redis connection even if queue shutdown fails", async () => {
    const worker = new AppWorker({ name: "test", redisUrl: "redis://localhost", process: vi.fn() });
    await worker.init();
    mocks.queue.close.mockRejectedValueOnce(new Error("queue close failed"));
    await expect(worker.close()).rejects.toThrow("Worker cleanup failed");
    expect(mocks.worker.close).toHaveBeenCalledOnce();
    expect(mocks.connection.quit).toHaveBeenCalledOnce();
  });
});
