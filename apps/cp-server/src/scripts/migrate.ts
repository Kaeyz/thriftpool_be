/* eslint-disable no-console */
import { migratePool } from "./migrate-pool";
import { migrateUsers } from "./migrate-users";
import { connectDatabases } from "./migration-common";

async function main() {
  const command = process.argv[2];
  if ((command !== "users" && command !== "pool") || process.argv.length !== 3) {
    throw new Error("Usage: pnpm migrate users | pnpm migrate pool");
  }
  const { oldConnection, newConnection, source } = await connectDatabases();
  try {
    const result =
      command === "users"
        ? await migrateUsers(oldConnection, newConnection, source)
        : await migratePool(oldConnection, newConnection, source);
    console.log("Migration committed:", result);
  } finally {
    await Promise.all([oldConnection.close(), newConnection.close()]);
  }
}

main().catch((error: unknown) => {
  console.error("Migration failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
