/* eslint-disable no-console */
import type { Migration } from "@packages/migration-core";

// This illustrative migration is not registered in runner.ts.
export const migration: Migration = {
  id: "001-example",
  description: "Demonstrate item-level migration reporting",
  async migrate({ connection, report }) {
    const items = ["first", "second"];
    const collection = connection.collection("_migration_example");
    await report.setPending(items);

    for (const [index, item] of items.entries()) {
      let failed = false;
      let failure: unknown;
      try {
        await collection.updateOne({ name: item }, { $set: { name: item } }, { upsert: true });
      } catch (error) {
        failed = true;
        failure = error;
      }

      if (failed) {
        await report.failed({ item, error: failure instanceof Error ? failure.message : String(failure) });
      } else {
        await report.success({ item });
      }
      await report.setPending(items.slice(index + 1));
    }
    console.log("Example migration finished");
  },
};
