# 🧩 Thriftpool Backend Monorepo

This is the monorepo for **ThriftPool backend Apps**, built using **npm workspaces** and **TypeScript**. It contains multiple Apps and shared packages managed in a single repository for consistency, scalability, and ease of development.

---

## 📚 Table of Contents

- [Repository Structure](#-repository-structure)
- [Getting Started](#-getting-started)
- [Running the Project](#-running-the-project)
- [Configuration](#-configuration)
- [Scripts](#-scripts)
- [Linting & Type Checking](#-linting--type-checking)
- [Apps & Packages](#-Apps--packages)
- [Working on the Repository](#-working-on-the-repository)
- [API Documentation](#-api-documentation)
- [Technologies Used](#-technologies-used)
- [Contributing](#-contributing)

---

## 📁 Repository Structure

```

/
├── apps/
   ├── cp-server        # Main API server (Express + TypeScript)
├── packages/           # Shared TypeScript utilities and types
├── .eslintrc.js        # ESLint configuration
├── tsconfig.json       # Base TypeScript config
├── package.json        # Root with npm workspaces
└── README.md           # This file

````

---

## 🚀 Getting Started

### Prerequisites

- Node.js `>=18.x`
- npm `>=8.x`

### Installation

```bash
pnpm install
cp .env.example .env
````

---

## 🔧 Running the Project

### Run All Apps

```bash
npm run dev
```

### Run a Specific Service

```bash
pnpm cp dev
```

---

## ⚙️ Configuration

Environment variables are defined in `.env` files (either at root of each service).

The admin API is available under `/admin-app`, with its own API documentation at
`/admin-app/docs` outside production. Authenticated admin endpoints require an
admin account, and role-management endpoints require the corresponding admin
permission.

On startup, the server ensures the default admin role and super admin exist.
Set the super-admin address in [`admin.ts`](./apps/cp-server/src/config/admin.ts)
before starting the server; a newly created account receives an onboarding email.

Community role-protected routes and uploads require active membership.

### User wallet currencies

The `USER_WALLET_CURRENCIES` constant in
[`wallet.const.ts`](./apps/cp-server/src/modules/wallets/common/wallet.const.ts)
controls which currencies can be used to create personal wallets. Removing a
currency does not affect existing wallets.

### Invoice and transaction references

New pool invoices and transactions receive immutable, unique `ref` values prefixed
`PNV-` and `TXN-`, respectively. A transaction's existing `reference` remains a
separate, user-supplied payment reference.

### Contribution trust scores

Starting a pool records a commitment for each slot. Each payable turn is worth
the contribution amount converted to USD and divided by 100; the slot's own
payout turn is excluded. A fully approved contribution earns its points only
when all payment parts were submitted by the invoice deadline. Approval may
occur later. Proof-based payments use the proof submission time. Fully approved
late contributions are recorded in `missedTurns`; unpaid or partially paid
contributions are not recorded there until fully approved. Previously scored
records are not backfilled with missed turns.

Scores are available at `GET /web-app/trust-scores/me` and, for members of the
active community, `GET /web-app/trust-scores/members/:memberId`. Point totals
are decimal strings; the score is null when there are no scored obligations.
Existing pools are not backfilled. Newly imported started pools receive score
records using the import's configured deadlines and the legacy submission
dates; rerunning an already completed import does not backfill it.

The rates in
[`exchange-rates.ts`](./apps/cp-server/src/modules/trust-scores/common/exchange-rates.ts)
are **test values, not current exchange rates**. Replace them before production
use. Each pool's score records retain the rate used at start.

### HTTP transactions

Routes using `useApiCtx({ dbTransaction: true })` must return success through
`getApiSuccessResponse` and use the shared HTTP error and input-validation
handlers. These finalize the transaction before sending a response. The
response finish and close handlers are cleanup fallbacks; directly sending a
success response can send it before the transaction commits.

### Asset registry

The community server records new Cloudinary uploads in its internal asset
registry. Uploads are categorized as `admin` or `community` based on the
request source. An upload is linked to a community only when the request
context contains one. Each record stores the entity, ID, and use case that
reference the file. The upload provider maps its resource type to the asset's
top-level `resourceType`; provider-specific metadata is stored separately.

The existing upload endpoint registers the asset before updating the entity.
Profile photos, community logos, and transaction proofs store the asset's
ObjectId. Reads populate it as `{ id, provider, fileName, filePath, url }`.
Older embedded media fields are not supported or backfilled. The handler
does not open a transaction; without one supplied by the caller, an entity
update failure does not roll back asset registration. The registry has no HTTP routes, and deleting an
unused asset record through the internal service does not delete the Cloudinary
file.

### Shared Redis cache

`@packages/runtime/cache` accepts an existing `ioredis` client. The caller owns
the connection lifecycle; the helper does not open or close it. The required
`serverPrefix` is prepended to every key so apps or environments sharing Redis can
keep their cache entries separate.

- `get(key)` reads from Redis only. A missing or expired key returns `undefined`;
  the caller decides whether to fetch fresh data.
- `set(key, value, ttlSeconds?)` stores a JSON value. Redis expires it after
  60 seconds by default. Pass a positive integer in seconds to override the
  TTL for that write.
- `delete(key)` invalidates an entry before it expires and returns `true` if a
  key was removed.

```ts
import { RedisCache } from "@packages/runtime/cache";

const cache = new RedisCache(redisConnection, { serverPrefix: "cp-server:staging:" });
await cache.set("settings", settings);
await cache.set("feature-flags", featureFlags, 300);
const cachedSettings = await cache.get("settings");
```

### Shared Socket.IO service

`@packages/runtime/socket` provides an instance-based Socket.IO service. Apps own
namespace names, authentication, authorization, rooms, and connection handlers:

```ts
import { createServer } from "node:http";
import { Socket } from "@packages/runtime/socket";

const httpServer = createServer(app); // the app's Express application
const socket = new Socket({ cors: { origin: ["https://example.com"], credentials: true } });
const notifications = socket.registerNamespace("/notifications");

notifications.use((connection, next) => {
  // Replace this with app-specific authentication and authorization.
  next(new Error("Socket authentication is not configured"));
});
notifications.on("connection", (connection) => {
  // Join authorized rooms and register app-specific event handlers here.
});

socket.init(httpServer);
httpServer.listen(3000);
```

Use `getIO(name)` for namespace operations, or `createEmitType` and `emitEvent`
to emit the imported manager's `{ eventEmit, body }` payload, optionally to a
room:

```ts
const notification = socket.createEmitType<{ title: string }, [string]>({
  namespace: "/notifications",
  eventName: "notifications",
  eventEmit: ([userId]) => `user:${userId}`,
});
socket.emitEvent(notification.create({ args: ["user-1"], body: { title: "Hello" } }), "user:user-1");
```

Clients must first be joined to the room by app-owned code. Call
`trackConnection(connection, key)` from a connection handler and `isConnected(key)`
for process-local presence; choose keys that include any
tenant and user identifiers needed for isolation. Room membership and presence
tracking are not authentication. Configure these explicitly in the app.
Use `await socket.isRoomConnected(namespace, room)` to check whether a room has
any connected sockets through the namespace's Socket.IO adapter.
Use `socket.getUserTarget(namespace, userId)` to generate a slash-prefixed
namespace and a private `user:<userId>` room for joining and delivery.

`socket.close()` disconnects clients and closes the attached HTTP server; use it
instead of closing that server separately during shutdown. The service does not
accept connections to unregistered namespaces, including the default `/`
namespace. Configure authentication before accepting connections.

### Community server sockets

The community server attaches Socket.IO to its HTTP server. It exposes `/web-app`
and `/admin-app`; authenticated connections join the room with the same name as
their namespace. The admin namespace also requires an admin account. The same
origin allowlist as HTTP applies to browser connections.

Connect with Socket.IO handshake auth containing `username`, `password` (the
server credentials used by the HTTP routes), and `token` (the user's access
token). Use TLS, and do not embed server credentials in a public browser bundle;
only trusted clients or a suitably authenticated backend should hold them.
Suspended or missing users are rejected. Token validity, user status, and admin
roles are checked when connecting, not continuously; an established connection
is not automatically closed when its token expires.
Application errors are reported through `connect_error`, with the `AppError`
payload (including `errorCode` and `message`) in the error's `data` property.

A namespace room includes **all** its authenticated users; do not send private
user data to it. Use the recipient's private room for notifications.

### Notifications and background worker

The notification module is reusable and is wired to pool-slot updates and
community invitations. Services can create one with:

```ts
import { NotificationService } from "@/modules/notifications";

await NotificationService.createNotification(ctx, {
  userId,
  namespace: "web-app", // or "admin-app" for an admin recipient
  type: "example",
  title: "Update",
  message: "There is an update.",
  data: {},
});
```

Both apps expose authenticated `GET /notifications` with `page` and `limit`.
Results are scoped to the current user and app. Authenticated sockets join a
private `user:<userId>` room in their namespace. In-app notifications arrive on
`notifications` as `{ eventEmit, body }`. The body includes `deliveryChannels`
for the enabled in-app and frontend-managed push channels. A client can acknowledge
each delivery with `notification:success` and `{ notificationId, channel }`, or
mark one read with `notification:read` and `{ notificationID }`. Errors arrive
on `notification:error`.

The shared BullMQ worker requires `REDIS_URL` and starts with cp-server. Each
notification queues an immediate socket delivery job and an email check delayed
by ten seconds on separate queues instead of polling MongoDB. The email check sends only if the
notification is still pending and email is enabled. Jobs are not automatically retried and
can fail if a transaction has not committed. Redis connections remain open while the
worker runs; jobs wait until a worker is running if the server sleeps.
Notifications pending from the previous polling implementation are not
automatically queued.
Socket rooms are currently process-local, so real-time delivery across multiple
server instances requires a shared Socket.IO adapter.

Worker events are collected in
[`worker.events.ts`](./apps/cp-server/src/runtime/worker/worker.events.ts).
Each registered event has its own queue and is queued by its event name with
`appWorker.addQueue("deliverNotification", { notificationId })`. Feature event
handlers live in their respective modules.
Services import the queue client from `@/runtime/worker/client`; startup registers
the event handlers with `appWorker.init(events)`. The socket instance similarly
lives in `@/runtime/socket/socket`, separate from socket-handler registration.

See the [frontend notification guide](./apps/cp-server/src/modules/notifications/README.md)
for the event contract, preferences, and notification types.

### Importing the legacy database

Set full MongoDB
connection URIs, including database names, in `OLD_DATABASE_URI` and
`NEW_DATABASE_URI`. The old database should be read-only; the destination must
support MongoDB transactions (a replica set or sharded cluster). Pause writes to
the old data and do not run imports concurrently. Back up the destination first.

Run the users import before importing any pools:

```bash
pnpm migrate users
```

The script reuses destination users with matching email addresses, without
changing them. New users retain supported bcrypt passwords and verification
status; inactive users become suspended. Legacy profile photos are ignored;
users can upload new ones. Existing destination users are not changed.
Unsupported passwords and malformed records stop the import. Tokens and PINs
are not copied.

If pool payment records include uploaded proofs, set
`OLD_CLOUDINARY_CLOUD_NAME`, `OLD_CLOUDINARY_API_KEY`, and
`OLD_CLOUDINARY_API_SECRET` for the account that owns the legacy files. Set
`NEW_CLOUDINARY_CLOUD_NAME`, `NEW_CLOUDINARY_API_KEY`, and
`NEW_CLOUDINARY_API_SECRET` for the destination account. These variables are
independent of the application's `CLOUDINARY_*` settings. The import copies
each proof to the destination under `legacy/<old-cloud-name>/<original-public-id>`
and records the new URL and metadata. Failed lookups, uploads, or unsupported
formats abort the database transaction; an uploaded Cloudinary copy can remain
if a later database operation fails, and reruns overwrite that same namespaced
copy.

For each pool, set `POOL_ID` to the old pool ID, `COMMUNITY_ID` to the new
community ID, `PAYMENT_MODE` to `direct_payment` or `via_pool_account`,
`PAYMENT_DEADLINE_VALUE` to a non-negative integer, and
`PAYMENT_DEADLINE_UNIT` to `day` or `week`. For `via_pool_account`, also set
`POOL_BANK_ACCOUNT_ID` to an existing destination bank account owned by the pool
owner and using the pool currency. Then run:

```bash
pnpm migrate pool
```

Legacy pools without a description are imported with an empty description.

Each command commits all destination writes in one transaction or aborts them
on error. The scripts maintain a `legacy_migration_mappings` collection to make
reruns safe; use the same old database URI host and database name on reruns.
Existing community memberships and bank accounts are reused where possible.
When a member has no legacy bank details, a single destination account owned by
the mapped user and matching the pool currency is used. Multiple matching
accounts abort the import rather than selecting one.

Started pools can only be imported as direct-payment pools. They require a
start date, accepted members with valid bank accounts, one contribution per
slot, and a consistent sequence of cycle states. Each contribution must identify
the member at its position, and payments must identify that member as receiver.
Each contribution amount must equal the pool's per-payer amount.
When a legacy contribution omits its amount, the pool amount is used.
The script creates invoices for every other slot, including pending invoices for
scheduled turns, and imports approved payments and their bank-account history.
Uploaded payments become pending approval. Payment `updatedAt` is used as the
best available completion timestamp; cycle dates and invoice deadlines are
derived from the legacy start date, interval and supplied deadline. These
derived values should be reviewed after import. Unresolved users, invitations
without users, inconsistent history and unsupported account details abort the
import instead of being silently skipped.

---

## 🧪 Linting & Type Checking

* Uses a shared **TypeScript** config at the root.
* Enforces code standards with **ESLint**.

```bash
npm run lint
```

---

## 📦 Apps & Packages

| Name              | Path                                                          | Description                          |
| ----------------  | ------------------------------------------------------------  | ------------------------------------ |
| **Community**     | [`/apps/cp-server`](./packages/community/README.md)           | REST API service using Express       |
| **Packages**      | [`/shared`](./shared/README.md)                               | Common types, utilities, and configs |

---

## 🛠️ Working on the Repository

### 🔀 Branching Strategy

* `main`: Production-ready, stable code.
* `dev`: Integration branch for ongoing development.
* `feat/*`, `fix/*`: Feature branches for individual changes.

### 🚧 Making Changes

1. **Pull latest changes**

   ```bash
   git checkout dev
   git pull origin dev
   ```

2. **Create a feature branch**

   ```bash
   git checkout -b feat/your-feature-name
   ```

3. **Work on your changes**, then commit using similar structure `feat(main_service): add user signup endpoint`

4. **Push and open a Pull Request**

   * Target branch: `dev`
   * PR title: use conventional commit style (e.g., `feat(api): add user signup endpoint`)

5. **Wait for review and approval**

   * Ensure tests pass
   * Lint errors resolved
   * CI status green

---

## 📘 API Documentation

The REST API is documented using **OpenAPI (Swagger)**.
You can access the live API documentation here:

🔗 **[Community Server Api Docs](https://cp-api.thriftpool.com/docs)**

---

## 🛠️ Main Technologies Used

* **Monorepo Management**: npm workspaces
* **Language**: TypeScript
* **Linting**: ESLint
* **API**: Express.js
* **Test**: Jest
* **Websocket**: Socketio

---

## 🤝 Contributing

We welcome all contributions! Here's how to get started:

1. Fork the repository
2. Create your feature branch: `git checkout -b feat/my-feature`
3. Commit your changes
4. Run `npm run lint && npm run build`
5. Submit a Pull Request

Please follow our commit conventions and keep PRs focused and well-documented.