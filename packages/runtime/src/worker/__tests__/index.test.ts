import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppWorker } from "../index";

const mocks = vi.hoisted(() => ({
  queues: new Map<string, {
    on: ReturnType<typeof vi.fn>;
    waitUntilReady: ReturnType<typeof vi.fn>;
    add: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  }>(),
  workers: new Map<string, {
    process: (job: { data: unknown }) => Promise<unknown>;
    on: ReturnType<typeof vi.fn>;
    waitUntilReady: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  }>(),
  connection: { on: vi.fn(), quit: vi.fn().mockResolvedValue(undefined), disconnect: vi.fn() },
  failReady: false,
}));

vi.mock("ioredis", () => ({
  default: vi.fn().mockImplementation(function () {
    return mocks.connection;
  }),
}));
vi.mock("bullmq", () => ({
  Queue: vi.fn().mockImplementation(function (name: string) {
    const queue = {
      on: vi.fn(),
      waitUntilReady: mocks.failReady
        ? vi.fn().mockRejectedValue(new Error("not ready"))
        : vi.fn().mockResolvedValue(undefined),
      add: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    mocks.queues.set(name, queue);
    return queue;
  }),
  Worker: vi.fn().mockImplementation(function (name: string, process: (job: { data: unknown }) => Promise<unknown>) {
    const worker = {
      process,
      on: vi.fn(),
      waitUntilReady: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    mocks.workers.set(name, worker);
    return worker;
  }),
}));

describe("AppWorker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.queues.clear();
    mocks.workers.clear();
    mocks.failReady = false;
  });

  it("uses a separate queue and worker for each event", async () => {
    const deliver = vi.fn().mockResolvedValue("delivered");
    const check = vi.fn().mockResolvedValue("checked");
    const run = vi.fn((handler: () => Promise<unknown>) => handler());
    const events = { deliver, check };
    const worker = new AppWorker<typeof events>({ name: "test", redisUrl: "redis://localhost", run });
    await worker.init(events);

    expect(await mocks.workers.get("test-deliver")?.process({ data: { id: 1 } })).toBe("delivered");
    expect(deliver).toHaveBeenCalledWith({ id: 1 });
    expect(run).toHaveBeenCalledOnce();
    await worker.addQueue("check", { id: 1 }, { delay: 10_000 });
    expect(mocks.queues.get("test-check")?.add).toHaveBeenCalledWith("check", { id: 1 }, { delay: 10_000 });
    expect(mocks.queues.get("test-deliver")?.add).not.toHaveBeenCalled();

    await worker.close();
    for (const queue of mocks.queues.values()) expect(queue.close).toHaveBeenCalledOnce();
    for (const eventWorker of mocks.workers.values()) expect(eventWorker.close).toHaveBeenCalledOnce();
    expect(mocks.connection.quit).toHaveBeenCalledOnce();
  });

  it("propagates event failures", async () => {
    const event = vi.fn().mockRejectedValue(new Error("job failed"));
    const events = { event };
    const worker = new AppWorker<typeof events>({
      name: "test",
      redisUrl: "redis://localhost",
    });
    await worker.init(events);
    await expect(mocks.workers.get("test-event")?.process({ data: {} })).rejects.toThrow("job failed");
    await worker.close();
  });

  it("cleans up partially initialized resources when startup fails", async () => {
    mocks.failReady = true;
    const events = { event: vi.fn() };
    const worker = new AppWorker<typeof events>({
      name: "test",
      redisUrl: "redis://localhost",
      run: (handler) => handler(),
    });
    await expect(worker.init(events)).rejects.toThrow("not ready");
    expect(mocks.connection.disconnect).toHaveBeenCalledOnce();
    expect(mocks.workers.get("test-event")?.close).toHaveBeenCalledWith(true);
    expect(mocks.queues.get("test-event")?.close).toHaveBeenCalledOnce();
  });

  it("closes remaining resources even if queue shutdown fails", async () => {
    const events = { event: vi.fn() };
    const worker = new AppWorker<typeof events>({
      name: "test",
      redisUrl: "redis://localhost",
      run: (handler) => handler(),
    });
    await worker.init(events);
    mocks.queues.get("test-event")?.close.mockRejectedValueOnce(new Error("queue close failed"));
    await expect(worker.close()).rejects.toThrow("Worker cleanup failed");
    expect(mocks.workers.get("test-event")?.close).toHaveBeenCalledOnce();
    expect(mocks.connection.quit).toHaveBeenCalledOnce();
  });
});
