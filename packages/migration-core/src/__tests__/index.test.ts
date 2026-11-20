/* eslint-disable no-console */
import type { Connection } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MigrationRunner } from "../index";
import type { Migration, MigrationContext } from "../index";

interface Run {
  app: string;
  migrationId: string;
  status: string;
  success: unknown[];
  failed: unknown[];
  pending: unknown[];
  error?: string;
}

function setup() {
  const records = new Map<string, Run>();
  const owners = new Map<string, string>();
  const key = (filter: { app: string; migrationId: string }) => `${filter.app}:${filter.migrationId}`;
  const runs = {
    createIndex: vi.fn(async () => "app_1_migrationId_1"),
    findOne: vi.fn(async (filter: { app: string; migrationId: string }) => records.get(key(filter)) ?? null),
    insertOne: vi.fn(async (record: Run) => {
      records.set(key(record), record);
    }),
    updateOne: vi.fn(
      async (
        filter: { app: string; migrationId: string; status: string },
        update: { $set?: Partial<Run>; $push?: Partial<Pick<Run, "success" | "failed">> }
      ) => {
        const record = records.get(key(filter));
        if (!record || record.status !== filter.status) return { matchedCount: 0 };
        if (update.$set) Object.assign(record, update.$set);
        if (update.$push && "success" in update.$push) record.success.push(update.$push.success);
        if (update.$push && "failed" in update.$push) record.failed.push(update.$push.failed);
        return { matchedCount: 1 };
      }
    ),
  };
  const locks = {
    insertOne: vi.fn(async (lock: { _id: string; owner: string }) => {
      if (owners.has(lock._id)) throw Object.assign(new Error("duplicate key"), { code: 11000 });
      owners.set(lock._id, lock.owner);
    }),
    deleteOne: vi.fn(async (lock: { _id: string; owner: string }) => {
      if (owners.get(lock._id) !== lock.owner) return { deletedCount: 0 };
      owners.delete(lock._id);
      return { deletedCount: 1 };
    }),
  };
  const connection = {
    readyState: 1,
    db: { collection: (name: string) => (name === "_migration_runs" ? runs : locks) },
  } as unknown as Connection;
  const runner = (migrations: Migration[]) => new MigrationRunner({ app: "app", connection, migrations });
  return { records, owners, runs, locks, connection, runner };
}

describe("MigrationRunner", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses console output and provides a context without a logger", async () => {
    const { runner, connection } = setup();
    const migrate = vi.fn(async (context: MigrationContext) => {
      expect(context).toMatchObject({ connection, report: expect.any(Object) });
      expect(context).not.toHaveProperty("logger");
    });
    await runner([{ id: "001", migrate }]).run();
    expect(console.log).toHaveBeenCalledWith("Applying 001");
    expect(console.log).toHaveBeenCalledWith("Completed 001");
  });

  it("orders migrations, persists item reports, and skips completed migrations on rerun", async () => {
    const { records, runner } = setup();
    const order: string[] = [];
    const migrations: Migration[] = [
      {
        id: "002",
        async migrate({ report }) {
          order.push("002");
          await report.setPending(["a", "b"]);
          await report.success({ item: "a" });
          await report.failed({ item: "b", error: "bad item" });
          await report.setPending([]);
        },
      },
      {
        id: "001",
        async migrate() {
          order.push("001");
        },
      },
    ];
    await runner(migrations).run();
    await runner(migrations).run();
    expect(order).toEqual(["001", "002"]);
    expect(records.get("app:002")).toMatchObject({
      status: "completed",
      success: [{ item: "a" }],
      failed: [{ item: "b", error: "bad item" }],
      pending: [],
    });
  });

  it("records a thrown error, stops subsequent migrations, and requires manual recovery", async () => {
    const { records, owners, runner } = setup();
    const error = new Error("migration failed");
    const next = vi.fn();
    const migrations: Migration[] = [
      {
        id: "001",
        async migrate({ report }) {
          await report.setPending([1, 2]);
          throw error;
        },
      },
      { id: "002", migrate: next },
    ];
    await expect(runner(migrations).run()).rejects.toBe(error);
    expect(records.get("app:001")).toMatchObject({ status: "failed", error: "migration failed", pending: [1, 2] });
    expect(next).not.toHaveBeenCalled();
    expect(owners.size).toBe(0);
    await expect(runner(migrations).run()).rejects.toThrow("manual recovery");
  });

  it("refuses an interrupted migration rather than rerunning it", async () => {
    const { records, runner } = setup();
    records.set("app:001", { app: "app", migrationId: "001", status: "running", success: [], failed: [], pending: [] });
    const migrate = vi.fn();
    await expect(runner([{ id: "001", migrate }]).run()).rejects.toThrow("manual recovery");
    expect(migrate).not.toHaveBeenCalled();
  });

  it("prevents concurrent runners for the same app", async () => {
    const { runner, owners } = setup();
    let unblock!: () => void;
    let started!: () => void;
    const gate = new Promise<void>((resolve) => {
      unblock = resolve;
    });
    const active = new Promise<void>((resolve) => {
      started = resolve;
    });
    const migrations: Migration[] = [
      {
        id: "001",
        async migrate() {
          started();
          await gate;
        },
      },
    ];
    const first = runner(migrations).run();
    await active;
    await expect(runner(migrations).run()).rejects.toThrow("lock for app already exists");
    unblock();
    await first;
    expect(owners.size).toBe(0);
  });

  it("preserves both the migration and tracking errors", async () => {
    const { runner, runs } = setup();
    const error = new Error("migration failed");
    const trackingError = new Error("database unavailable");
    runs.updateOne.mockRejectedValueOnce(trackingError);
    let caught: unknown;
    try {
      await runner([
        {
          id: "001",
          async migrate() {
            throw error;
          },
        },
      ]).run();
    } catch (failure) {
      caught = failure;
    }
    expect(caught).toBeInstanceOf(AggregateError);
    expect((caught as AggregateError).errors).toEqual([error, trackingError]);
  });

  it("stops and marks the migration failed when an item report cannot be saved", async () => {
    const { runner, runs, records } = setup();
    const error = new Error("report write failed");
    runs.updateOne.mockRejectedValueOnce(error);
    await expect(
      runner([
        {
          id: "001",
          async migrate({ report }) {
            await report.success("item");
          },
        },
      ]).run()
    ).rejects.toBe(error);
    expect(records.get("app:001")).toMatchObject({ status: "failed", error: error.message, success: [] });
  });

  it("preserves a migration error if releasing the lock also fails", async () => {
    const { runner, locks } = setup();
    const error = new Error("migration failed");
    const lockError = new Error("lock release failed");
    locks.deleteOne.mockRejectedValueOnce(lockError);
    let caught: unknown;
    try {
      await runner([
        {
          id: "001",
          async migrate() {
            throw error;
          },
        },
      ]).run();
    } catch (failure) {
      caught = failure;
    }
    expect(caught).toBeInstanceOf(AggregateError);
    expect((caught as AggregateError).errors).toEqual([error, lockError]);
  });

  it("validates migration IDs before acquiring a lock", async () => {
    const { runner, locks } = setup();
    const migration = { id: "001", async migrate() {} };
    await expect(runner([migration, migration]).run()).rejects.toThrow("Duplicate migration ID");
    await expect(runner([{ ...migration, id: " " }]).run()).rejects.toThrow("Migration ID must not be empty");
    expect(locks.insertOne).not.toHaveBeenCalled();
  });
});
