import { randomUUID } from "node:crypto";
import type { Connection } from "mongoose";

interface MigrationLock {
  _id: string;
  owner: string;
  startedAt: Date;
}

// A lock covers the entire migration sequence, so concurrent runners cannot
// execute different migrations for the same app out of order.
export async function withMigrationLock(db: NonNullable<Connection["db"]>, app: string, run: () => Promise<void>): Promise<void> {
  const locks = db.collection<MigrationLock>("_migration_locks");
  const owner = randomUUID();
  try {
    await locks.insertOne({ _id: app, owner, startedAt: new Date() });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw new Error(`Migration lock for ${app} already exists; another runner may be active or recovery may be required`, {
        cause: error,
      });
    }
    throw error;
  }

  const release = async (): Promise<void> => {
    // The owner check prevents this runner from deleting another runner's lock.
    const result = await locks.deleteOne({ _id: app, owner });
    if (result.deletedCount !== 1) throw new Error(`Migration lock for ${app} was lost`);
  };

  try {
    await run();
  } catch (error) {
    try {
      await release();
    } catch (lockError) {
      // Keep both errors when cleanup fails instead of hiding the migration error.
      throw new AggregateError([error, lockError], `Migration runner failed and the lock for ${app} could not be released`);
    }
    throw error;
  }
  await release();
}
