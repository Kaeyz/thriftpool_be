/* eslint-disable no-console */
import type { Connection } from "mongoose";
import { withMigrationLock } from "./migration-lock";
import type { Migration, MigrationReport, MigrationRun, MigrationRunnerOptions } from "./migration.types";

function getMigrationRuns(db: NonNullable<Connection["db"]>) {
  return db.collection<MigrationRun>("_migration_runs");
}

type MigrationRuns = ReturnType<typeof getMigrationRuns>;

async function runMigration(runs: MigrationRuns, app: string, connection: Connection, migration: Migration): Promise<void> {
  const filter = { app, migrationId: migration.id };
  const existing = await runs.findOne(filter);
  if (existing?.status === "completed") {
    console.log(`Skipping ${migration.id}`);
    return;
  }
  // A partial migration may have written data, so it must be inspected before retrying.
  if (existing) throw new Error(`Migration ${migration.id} is ${existing.status}; manual recovery is required`);

  console.log(`Applying ${migration.id}`);
  await runs.insertOne({
    ...filter,
    status: "running",
    startedAt: new Date(),
    success: [],
    failed: [],
    pending: [],
  });

  // All report updates require a running record; do not silently lose progress.
  const updateRun = async (update: Parameters<MigrationRuns["updateOne"]>[1]): Promise<void> => {
    const result = await runs.updateOne({ ...filter, status: "running" }, update);
    if (result.matchedCount !== 1) throw new Error(`Running migration record for ${migration.id} was lost`);
  };
  const report: MigrationReport = {
    success: (value) => updateRun({ $push: { success: value } }),
    failed: (value) => updateRun({ $push: { failed: value } }),
    setPending: (values) => updateRun({ $set: { pending: values } }),
  };

  try {
    await migration.migrate({ connection, report });
    await updateRun({ $set: { status: "completed", completedAt: new Date() } });
  } catch (error) {
    try {
      await updateRun({
        $set: { status: "failed", error: error instanceof Error ? error.message : String(error) },
      });
    } catch (trackingError) {
      // Preserve the original failure if recording it also fails.
      throw new AggregateError([error, trackingError], `Migration ${migration.id} failed and its failure could not be recorded`);
    }
    console.log(`Failed ${migration.id}`, error);
    throw error;
  }
  console.log(`Completed ${migration.id}`);
}

export class MigrationRunner {
  constructor(private readonly options: MigrationRunnerOptions) {}

  async run(): Promise<void> {
    const { app, connection, migrations } = this.options;
    if (!app.trim()) throw new Error("Migration app must not be empty");
    const ids = new Set<string>();
    for (const migration of migrations) {
      if (!migration.id.trim()) throw new Error("Migration ID must not be empty");
      if (ids.has(migration.id)) throw new Error(`Duplicate migration ID: ${migration.id}`);
      ids.add(migration.id);
    }
    if (connection.readyState !== 1 || !connection.db) {
      throw new Error("Migration runner requires an open database connection");
    }

    const db = connection.db;
    await withMigrationLock(db, app, async () => {
      const runs = getMigrationRuns(db);
      // The index guarantees one tracking record per migration and app.
      await runs.createIndex({ app: 1, migrationId: 1 }, { unique: true });
      const ordered = [...migrations].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      for (const migration of ordered) {
        await runMigration(runs, app, connection, migration);
      }
      console.log(`All migrations completed for ${app}`);
    });
  }
}
