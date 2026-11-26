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