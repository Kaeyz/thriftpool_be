import mongoose from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DB } from "../db";

vi.mock("./keys", () => ({
  getKeys: () => ({ mongoUri: "mongodb://localhost", appEnv: "test" }),
}));

describe("database shutdown", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("disconnects immediately and cancels the idle disconnect timer", async () => {
    vi.useFakeTimers();
    const disconnect = vi.spyOn(mongoose, "disconnect").mockResolvedValue(mongoose);
    DB.disconnectDB();
    await DB.shutdown();
    await vi.runAllTimersAsync();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
