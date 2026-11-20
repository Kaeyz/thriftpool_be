/* eslint-disable no-console */
import { MigrationRunner } from "@packages/migration-core";
import type { Migration } from "@packages/migration-core";
import mongoose from "mongoose";
import { DB } from "../config/db";

// Register reviewed migrations here in addition to adding them to migrations/.
const migrations: Migration[] = [];

async function main(): Promise<void> {
  await DB.connect();
  try {
    await new MigrationRunner({
      app: "cp-server",
      connection: mongoose.connection,
      migrations,
    }).run();
  } catch (error) {
    try {
      await mongoose.connection.close();
    } catch (closeError) {
      throw new AggregateError([error, closeError], "Migration failed and the database connection could not be closed");
    }
    throw error;
  }
  await mongoose.connection.close();
}

main().catch((error: unknown) => {
  console.error("Migration runner failed", error);
  process.exitCode = 1;
});
