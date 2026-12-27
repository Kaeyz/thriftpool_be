import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupWorker } from "../index";
import { events } from "../worker.events";
import { DB } from "@/config/db";

type WorkerRun = (handler: () => Promise<unknown>) => Promise<unknown>;
const mocks = vi.hoisted(() => ({
  run: undefined as WorkerRun | undefined,
  init: vi.fn(),
  deliver: vi.fn(),
  check: vi.fn(),
}));

vi.mock("@packages/runtime/worker", () => ({
  AppWorker: class {
    init = mocks.init;
    constructor(config: { run: WorkerRun }) {
      mocks.run = config.run;
    }
  },
}));
vi.mock("@/config/keys", () => ({ getKeys: () => ({ appEnv: "test", redisUrl: "redis://localhost" }) }));
vi.mock("@/config/db", () => ({ DB: { connectDB: vi.fn(), disconnectDB: vi.fn() } }));
vi.mock("@/modules/notifications/services/notification.service", () => ({
  NotificationService: { deliverNotification: mocks.deliver, checkNotification: mocks.check },
}));

const run = (handler: () => Promise<unknown>) => {
  if (!mocks.run) throw new Error("Worker not configured");
  return mocks.run(handler);
};

describe("notification worker events", () => {
  beforeEach(() => vi.resetAllMocks());

  it("starts the event worker", async () => {
    await setupWorker();
    expect(mocks.init).toHaveBeenCalledOnce();
    expect(mocks.init).toHaveBeenCalledWith(events);
  });

  it("processes a notification job by ID and releases the database", async () => {
    const notificationId = "507f191e810c19729de860eb";
    await run(() => events.deliverNotification({ notificationId }));
    expect(DB.connectDB).toHaveBeenCalledOnce();
    expect(mocks.deliver).toHaveBeenCalledWith({ requestSource: "system" }, notificationId);
    expect(DB.disconnectDB).toHaveBeenCalledOnce();
  });

  it("processes the delayed email check", async () => {
    const notificationId = "507f191e810c19729de860eb";
    await run(() => events.checkNotification({ notificationId }));
    expect(mocks.check).toHaveBeenCalledWith({ requestSource: "system" }, notificationId);
    expect(DB.disconnectDB).toHaveBeenCalledOnce();
  });

  it("surfaces delivery failures and releases the database", async () => {
    mocks.deliver.mockRejectedValue(new Error("delivery failed"));
    await expect(run(() => events.deliverNotification({ notificationId: "507f191e810c19729de860eb" }))).rejects.toThrow(
      "delivery failed"
    );
    expect(DB.disconnectDB).toHaveBeenCalledOnce();
  });

  it("rejects malformed notification jobs", async () => {
    await expect(run(() => events.deliverNotification({ notificationId: "invalid" }))).rejects.toThrow();
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(DB.disconnectDB).toHaveBeenCalledOnce();
  });
});
