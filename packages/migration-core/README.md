# Migration core

`@packages/migration-core` runs explicitly registered migrations against an
already-connected Mongoose connection. Each server owns its connection, runner,
and list of migrations; see the [cp-server example](../../apps/cp-server/src/migration/).
The runner does not run as part of normal server startup.

Add a migration to the server's `migrations/` folder and register it in its
runner. IDs must be unique, nonempty, and sortable in execution order (for
example, `001-name`, `002-name`). Migrations run in ascending ID order.
Completed migrations are skipped on subsequent runs. Do not edit an already
completed migration; add a new one instead.

For example, to opt into the illustrative migration in `cp-server`, import it
in `runner.ts` and include it in `migrations`. It writes sample records to
`_migration_example`, not to an application collection. Replace it with
reviewed migrations appropriate for the app.

The context provides `connection` and `report`. Use `console.log` for output:

- `await report.success(value)` appends an item to `success`.
- `await report.failed(value)` appends an item to `failed`.
- `await report.setPending(values)` replaces the `pending` array.

Values must be BSON-serializable. These arrays are stored in the migration's
`_migration_runs` document in the target database. Avoid sensitive data and
large reports: MongoDB's 16 MiB document limit applies. Reporting is explicit;
the runner does not automatically move items between arrays. Catch individual
item errors in the migration, report them, and continue if appropriate. An item
in `failed` does not fail the whole migration: if the function returns normally,
the migration is marked completed and will not be retried automatically.

Writes and reports are not transactional as a group. A crash can happen between
an application write and its report, so write migrations to be idempotent and
check the actual data during recovery. Use transactions where appropriate.
Any external connection needed by a migration must be opened and closed by that
migration; the runner only uses the supplied application connection.

For example, a legacy import can open a separate connection:

```ts
import mongoose from "mongoose";
import type { Migration } from "@packages/migration-core";

export const migration: Migration = {
  id: "001-import-legacy-users",
  async migrate({ connection, report }) {
    const uri = process.env.LEGACY_MONGODB_URI;
    if (!uri) throw new Error("LEGACY_MONGODB_URI is required");
    const legacy = await mongoose.createConnection(uri).asPromise();
    try {
      const users = connection.collection("users");
      for await (const user of legacy.collection("users").find()) {
        await report.setPending([{ legacyId: user._id }]);
        let failed = false;
        let failure: unknown;
        try {
          await users.updateOne(
            { legacyId: user._id },
            { $set: { legacyId: user._id, name: user.name, email: user.email } },
            { upsert: true }
          );
        } catch (error) {
          failed = true;
          failure = error;
        }
        if (failed) {
          await report.failed({ legacyId: user._id, error: String(failure) });
        } else {
          await report.success({ legacyId: user._id });
        }
        await report.setPending([]);
      }
      console.log("Legacy user import finished");
    } finally {
      await legacy.close();
    }
  },
};
```

This is a template, not a ready-to-run user import: adapt field mappings,
validation, indexes, and error handling to the target application's schema.
Here `pending` represents only the item currently being processed.

## Failure and recovery

A thrown error marks the migration `failed`, stops later migrations, and causes
the runner to reject. An interrupted migration can remain `running`. Neither
is automatically retried. Inspect the migration record and application data,
resolve partial writes and item failures, and preserve the report if needed.
Only after deciding that rerunning is safe, delete the specific run record
identified by `app` and `migrationId`, then run again. Deleting it also deletes
its reports. Alternatively, if the work is fully resolved, an operator may
mark the record completed and set `completedAt`.

A lock in `_migration_locks`, keyed by app, prevents concurrent runners for
the same app and database. A process crash can leave a lock behind. Before
deleting a stale lock, **verify that its runner is no longer active**; then
delete only the document whose `_id` is the app name and follow the run-record
recovery procedure above. Never remove an active lock: the runner does not use
leases or automatically expire locks.
