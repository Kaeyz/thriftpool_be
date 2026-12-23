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

### Invoice and transaction references

New pool invoices and transactions receive immutable, unique `ref` values prefixed
`PNV-` and `TXN-`, respectively. A transaction's existing `reference` remains a
separate, user-supplied payment reference.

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

Both namespaces provide an example: `example:ping` replies to the sender with
`example:pong`. For example, using `socket.io-client` in a trusted client:

```ts
import { io } from "socket.io-client";

const connection = io(`${serverUrl}/web-app`, {
  auth: { username, password, token: accessToken },
});
connection.on("connect", () => connection.emit("example:ping"));
connection.on("example:pong", (payload) => console.log(payload));
connection.on("connect_error", (error) => console.error(error.message));
```

Use `/admin-app` with an admin access token for the other namespace. On the
server, create and emit an event to a namespace room as follows:

```ts
import { socketService } from "@/runtime/socket";

const announcement = socketService.createEmitType<{ text: string }>({
  namespace: "/web-app", // use "/admin-app" for the admin room
  eventName: "example:announcement",
  eventEmit: () => "example:announcement",
});
socketService.emitEvent(announcement.create({ args: [], body: { text: "Hello" } }), "/web-app");
```

Listen with `connection.on("example:announcement", handler)` on the matching
namespace. A namespace room includes **all** its authenticated users; do not
send private user data to it. The example ping handler is in
[`example.handler.ts`](./apps/cp-server/src/runtime/socket/handlers/example.handler.ts).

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

The shared BullMQ worker requires `REDIS_URL` and starts with cp-server. Its
scheduled job checks MongoDB for committed notifications every five seconds;
this avoids sending notifications from transactions that later roll back. Online
users receive socket events for enabled in-app or push channels; offline users
receive email when enabled. Failed attempts are retried; a crash during an email
send can result in a duplicate email.
Socket rooms are currently process-local, so real-time delivery across multiple
server instances requires a shared Socket.IO adapter.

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
status; inactive users become suspended. Unsupported passwords and malformed
records stop the import. Tokens and PINs are not copied.

For each pool, set `POOL_ID` to the old pool ID, `COMMUNITY_ID` to the new
community ID, `PAYMENT_MODE` to `direct_payment` or `via_pool_account`,
`PAYMENT_DEADLINE_VALUE` to a non-negative integer, and
`PAYMENT_DEADLINE_UNIT` to `day` or `week`. For `via_pool_account`, also set
`POOL_BANK_ACCOUNT_ID` to an existing destination bank account owned by the pool
owner and using the pool currency. Then run:

```bash
pnpm migrate pool
```

Each command commits all destination writes in one transaction or aborts them
on error. The scripts maintain a `legacy_migration_mappings` collection to make
reruns safe; use the same old database URI host and database name on reruns.
Existing community memberships and bank accounts are reused where possible.

Started pools can only be imported as direct-payment pools. They require a
start date, accepted members with valid bank accounts, one contribution per
slot, and a consistent sequence of cycle states. Each contribution must identify
the member at its position, and payments must identify that member as receiver.
Each contribution amount must equal the pool's per-payer amount.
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