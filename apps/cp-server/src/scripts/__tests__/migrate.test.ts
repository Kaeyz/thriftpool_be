import { compareSync, hashSync } from "bcryptjs";
import Decimal from "decimal.js";
import { Types, type Connection } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { migratePool } from "../migrate-pool";
import { migrateUsers } from "../migrate-users";
import { mappingId } from "../migration-common";

const cloudinary = vi.hoisted(() => {
  let currentConfig: Record<string, unknown> = {};
  return {
    resource: vi.fn(),
    upload: vi.fn(),
    config: vi.fn((newConfig?: boolean | Record<string, unknown>) => {
      if (newConfig === true) currentConfig = {};
      else if (newConfig) currentConfig = { ...currentConfig, ...newConfig };
      return currentConfig;
    }),
  };
});
vi.mock("cloudinary", () => ({
  v2: {
    api: { resource: cloudinary.resource },
    config: cloudinary.config,
    uploader: { upload: cloudinary.upload },
  },
}));

type Doc = Record<string, unknown>;
type Store = Map<string, Doc[]>;

function matches(doc: Doc, query: Doc): boolean {
  return Object.entries(query).every(([key, value]) => {
    if (key === "$or" && Array.isArray(value)) return value.some((part: Doc) => matches(doc, part));
    const actual = key.split(".").reduce<unknown>((current, part) => {
      return current && typeof current === "object" ? Reflect.get(current, part) : undefined;
    }, doc);
    if (value && typeof value === "object" && "$in" in value && Array.isArray(value.$in)) {
      return value.$in.some((item: unknown) => matches({ value: actual }, { value: item }));
    }
    return value instanceof Types.ObjectId ? actual instanceof Types.ObjectId && value.equals(actual) : value === actual;
  });
}

function fakeConnection(initial: Store) {
  let committed = initial;
  const session: {
    store: Store;
    withTransaction: (run: () => Promise<unknown>) => Promise<unknown>;
    endSession: () => Promise<void>;
  } = {
    store: new Map(),
    async withTransaction(run) {
      this.store = new Map([...committed].map(([key, values]) => [key, [...values]]));
      const result = await run();
      committed = this.store;
      return result;
    },
    endSession: vi.fn(async () => {}),
  };
  const db = {
    collection(name: string) {
      const records = (options?: { session?: typeof session }) => {
        const store = options?.session ? options.session.store : committed;
        if (!store.has(name)) store.set(name, []);
        return store.get(name) ?? [];
      };
      return {
        find(query: Doc = {}, options?: { session?: typeof session }) {
          const found = records(options).filter((doc) => matches(doc, query));
          return {
            limit(count: number) {
              return { toArray: async () => found.slice(0, count) };
            },
            toArray: async () => found,
          };
        },
        async findOne(query: Doc, options?: { session?: typeof session }) {
          return records(options).find((doc) => matches(doc, query)) ?? null;
        },
        async insertOne(doc: Doc, options?: { session?: typeof session }) {
          if (!options?.session) throw new Error("Write without transaction session");
          const id = doc._id ?? new Types.ObjectId();
          if (records(options).some((item) => matches(item, { _id: id }))) throw new Error("Duplicate ID");
          records(options).push({ ...doc, _id: id });
          return { insertedId: id };
        },
        async updateOne(
          query: Doc,
          update: { $inc: Record<string, Types.Decimal128>; $setOnInsert: Doc; $set: Doc },
          options: { session: typeof session; upsert: boolean }
        ) {
          const items = records(options);
          const index = items.findIndex((doc) => matches(doc, query));
          const existing = items[index];
          const doc = {
            ...(existing ?? { ...query, ...update.$setOnInsert, _id: update.$setOnInsert._id ?? new Types.ObjectId() }),
            ...update.$set,
          };
          for (const [key, increment] of Object.entries(update.$inc)) {
            const previous = existing?.[key];
            doc[key] = Types.Decimal128.fromString(
              new Decimal(previous instanceof Types.Decimal128 ? previous.toString() : "0").plus(increment.toString()).toFixed()
            );
          }
          if (index === -1) items.push(doc);
          else items[index] = doc;
        },
        async findOneAndUpdate(
          query: Doc,
          update: { $setOnInsert: Doc; $addToSet: { usages: Doc } },
          options: { session: typeof session; upsert: true; returnDocument: "after" }
        ) {
          const items = records(options);
          const index = items.findIndex((doc) => matches(doc, query));
          const existing = items[index];
          const usage = update.$addToSet.usages;
          const usages: Doc[] = Array.isArray(existing?.usages) ? existing.usages : [];
          const doc = {
            ...(existing ?? { ...update.$setOnInsert, _id: new Types.ObjectId() }),
            usages: usages.some((item) => matches(item, usage)) ? usages : [...usages, usage],
          };
          if (index === -1) items.push(doc);
          else items[index] = doc;
          return doc;
        },
      };
    },
  };
  return {
    connection: { db, startSession: async () => session } as unknown as Connection,
    records: (name: string) => committed.get(name) ?? [],
    session,
  };
}

const source = "old";
const date = new Date("2024-01-31T12:00:00Z");
const hash = `$2b$10$${"a".repeat(53)}`;
const user = (id: Types.ObjectId, email: string, password = hash) => ({
  _id: id,
  firstName: "First",
  lastName: "Last",
  email: { address: email, isVerified: true },
  password,
  isActive: true,
  createdAt: date,
  updatedAt: date,
});

function stubCloudinary() {
  vi.stubEnv("OLD_CLOUDINARY_CLOUD_NAME", "legacy");
  vi.stubEnv("OLD_CLOUDINARY_API_KEY", "old-test-key");
  vi.stubEnv("OLD_CLOUDINARY_API_SECRET", "old-test-secret");
  vi.stubEnv("NEW_CLOUDINARY_CLOUD_NAME", "current");
  vi.stubEnv("NEW_CLOUDINARY_API_KEY", "test-key");
  vi.stubEnv("NEW_CLOUDINARY_API_SECRET", "test-secret");
}

afterEach(() => {
  vi.unstubAllEnvs();
  cloudinary.resource.mockReset();
  cloudinary.upload.mockReset();
});

describe("standalone migration scripts", () => {
  it("reuses users, migrates new users and safely reruns", async () => {
    const oldA = new Types.ObjectId();
    const oldB = new Types.ObjectId();
    const existing = new Types.ObjectId();
    const old = fakeConnection(new Map([["users", [user(oldA, "a@example.com"), user(oldB, "b@example.com")]]]));
    const target = fakeConnection(new Map([["users", [{ _id: existing, email: { address: "a@example.com" } }]]]));

    expect(await migrateUsers(old.connection, target.connection, source)).toEqual({ created: 1, reused: 1 });
    expect(target.records("users")).toHaveLength(2);
    expect(target.records("legacy_migration_mappings")).toContainEqual({
      _id: mappingId(source, "user", oldA),
      targetId: existing,
    });
    expect(await migrateUsers(old.connection, target.connection, source)).toEqual({ created: 0, reused: 2 });
    expect(target.records("users")).toHaveLength(2);
  });

  it("preserves compatible passwords and suspends inactive users", async () => {
    const legacyUser = { ...user(new Types.ObjectId(), "inactive@example.com", hashSync("password", 4)), isActive: false };
    const old = fakeConnection(new Map([["users", [legacyUser]]]));
    const target = fakeConnection(new Map());
    await migrateUsers(old.connection, target.connection, source);
    const migrated = target.records("users")[0];
    expect(migrated.isSuspended).toBe(true);
    expect(typeof migrated.password === "string" && compareSync("password", migrated.password)).toBe(true);
  });

  it("ignores legacy user photos, including invalid or missing files", async () => {
    const old = fakeConnection(
      new Map([
        [
          "users",
          [
            {
              ...user(new Types.ObjectId(), "photo@example.com"),
              profilePhoto: { publicId: "missing", url: "https://res.cloudinary.com/legacy/image/upload/missing.jpg" },
            },
            { ...user(new Types.ObjectId(), "invalid@example.com"), profilePhoto: "invalid" },
          ],
        ],
      ])
    );
    const target = fakeConnection(new Map());

    expect(await migrateUsers(old.connection, target.connection, source)).toEqual({ created: 2, reused: 0 });
    expect(target.records("users").every((record) => !("profilePhoto" in record))).toBe(true);
    expect(target.records("assets")).toHaveLength(0);
    expect(cloudinary.resource).not.toHaveBeenCalled();
    expect(cloudinary.upload).not.toHaveBeenCalled();
  });

  it("passes all user writes through the transaction and aborts on invalid data", async () => {
    const old = fakeConnection(
      new Map([
        [
          "users",
          [user(new Types.ObjectId(), "a@example.com"), user(new Types.ObjectId(), "b@example.com", "not-a-bcrypt-hash")],
        ],
      ])
    );
    const target = fakeConnection(new Map());
    await expect(migrateUsers(old.connection, target.connection, source)).rejects.toThrow("supported bcrypt");
    expect(target.records("users")).toHaveLength(0);
    expect(target.records("legacy_migration_mappings")).toHaveLength(0);
    expect(target.session.endSession).toHaveBeenCalledOnce();
  });

  it("imports a pool with partial payments, pending invoices and account history atomically", async () => {
    stubCloudinary();
    const photo = { publicId: "proofs/receipt.pdf", url: "https://res.cloudinary.com/legacy/raw/upload/receipt.pdf" };
    const oldMeta = {
      asset_id: "cloudinary-proof",
      public_id: photo.publicId,
      resource_type: "raw",
      secure_url: photo.url,
      bytes: 456,
      version: 1,
    };
    cloudinary.resource.mockResolvedValue(oldMeta);
    cloudinary.upload.mockResolvedValue({
      ...oldMeta,
      public_id: "legacy/legacy/proofs/receipt.pdf",
      secure_url: "https://res.cloudinary.com/current/raw/upload/legacy/legacy/proofs/receipt.pdf",
    });
    const community = new Types.ObjectId();
    const oldPool = new Types.ObjectId();
    const userA = new Types.ObjectId();
    const userB = new Types.ObjectId();
    const targetA = new Types.ObjectId();
    const targetB = new Types.ObjectId();
    const invitationA = new Types.ObjectId();
    const invitationB = new Types.ObjectId();
    const turnA = new Types.ObjectId();
    const turnB = new Types.ObjectId();
    const common = { createdAt: date, updatedAt: date };
    const legacy = fakeConnection(
      new Map([
        [
          "pools",
          [
            {
              _id: oldPool,
              name: "Pool",
              amount: "100",
              currency: "naira",
              maxNoOfUsers: 2,
              adminId: userA.toString(),
              paymentInterval: "monthly",
              poolState: "ongoing",
              poolStartDate: date,
              ...common,
              members: [
                {
                  _id: invitationA,
                  user: userA,
                  position: 1,
                  membershipStatus: "accepted",
                  accountDetails: { accountName: "A", bankName: "Bank", accountNumber: "1234567890" },
                },
                {
                  _id: invitationB,
                  user: userB,
                  position: 2,
                  membershipStatus: "accepted",
                  accountDetails: { accountName: "B", bankName: "Bank", accountNumber: "1234567891" },
                },
              ],
            },
          ],
        ],
        [
          "contributions",
          [
            {
              _id: turnA,
              pool: oldPool,
              user: userA,
              amount: "100",
              currency: "naira",
              memberInvitationId: invitationA.toString(),
              contributionNumber: 1,
              status: "ongoing",
              ...common,
            },
            {
              _id: turnB,
              pool: oldPool,
              user: userB,
              amount: "100",
              currency: "naira",
              memberInvitationId: invitationB.toString(),
              contributionNumber: 2,
              status: "scheduled",
              ...common,
            },
          ],
        ],
        [
          "payments",
          [
            {
              _id: new Types.ObjectId(),
              pool: oldPool,
              contribution: turnA,
              payer: userB,
              receiver: userA,
              amount: "40",
              currency: "naira",
              status: "approved",
              photo,
              ...common,
            },
          ],
        ],
      ])
    );
    const newTarget = (bankAccounts: Doc[] = []) =>
      fakeConnection(
        new Map([
          ["communities", [{ _id: community }]],
          ["bank_accounts", bankAccounts],
          [
            "users",
            [
              { _id: targetA, email: { address: "a@example.com" } },
              { _id: targetB, email: { address: "b@example.com" } },
            ],
          ],
          [
            "legacy_migration_mappings",
            [
              { _id: mappingId(source, "user", userA), targetId: targetA },
              { _id: mappingId(source, "user", userB), targetId: targetB },
            ],
          ],
        ])
      );
    const target = newTarget();
    vi.stubEnv("POOL_ID", oldPool.toString());
    vi.stubEnv("COMMUNITY_ID", community.toString());
    vi.stubEnv("PAYMENT_MODE", "direct_payment");
    vi.stubEnv("PAYMENT_DEADLINE_VALUE", "2");
    vi.stubEnv("PAYMENT_DEADLINE_UNIT", "day");

    delete legacy.records("contributions")[0].amount;
    const members = legacy.records("pools")[0].members;
    if (!Array.isArray(members)) throw new Error("Missing test pool members");
    const legacyAccountDetails = members[1].accountDetails;
    members[1].accountDetails = {};
    const fallbackAccountId = new Types.ObjectId();
    const account = { _id: fallbackAccountId, user: targetB, accountDetail: { currencyCode: "NGN" } };
    const wrongAccounts = [
      { _id: new Types.ObjectId(), user: targetB, accountDetail: { currencyCode: "USD" } },
      { _id: new Types.ObjectId(), user: targetA, accountDetail: { currencyCode: "NGN" } },
    ];
    const missingAccountTarget = newTarget(wrongAccounts);
    await expect(migratePool(legacy.connection, missingAccountTarget.connection, source)).rejects.toThrow(
      `Missing bank account for legacy user ${userB}`
    );
    expect(missingAccountTarget.records("pools")).toHaveLength(0);

    const ambiguousTarget = newTarget([
      account,
      { _id: new Types.ObjectId(), user: targetB, accountDetail: { currencyCode: "NGN" } },
    ]);
    await expect(migratePool(legacy.connection, ambiguousTarget.connection, source)).rejects.toThrow(
      `Multiple matching bank accounts for legacy user ${userB}`
    );
    expect(ambiguousTarget.records("pools")).toHaveLength(0);

    const fallbackTarget = newTarget([account, ...wrongAccounts]);
    await migratePool(legacy.connection, fallbackTarget.connection, source);
    expect(fallbackTarget.records("pool_slots")).toContainEqual(
      expect.objectContaining({ position: 2, paymentInfo: expect.objectContaining({ bankAccount: fallbackAccountId }) })
    );
    expect(fallbackTarget.records("transactions")).toContainEqual(
      expect.objectContaining({ fromBankAccount: fallbackAccountId })
    );
    members[1].accountDetails = legacyAccountDetails;

    const lookupFailure = newTarget();
    cloudinary.resource.mockRejectedValueOnce(new Error("Cloudinary unavailable"));
    await expect(migratePool(legacy.connection, lookupFailure.connection, source)).rejects.toThrow("Cloudinary unavailable");
    expect(lookupFailure.records("pools")).toHaveLength(0);
    expect(lookupFailure.records("assets")).toHaveLength(0);

    const uploadFailure = newTarget();
    cloudinary.upload.mockRejectedValueOnce(new Error("Cloudinary copy failed"));
    await expect(migratePool(legacy.connection, uploadFailure.connection, source)).rejects.toThrow("Cloudinary copy failed");
    expect(uploadFailure.records("pools")).toHaveLength(0);
    expect(uploadFailure.records("assets")).toHaveLength(0);

    const result = await migratePool(legacy.connection, target.connection, source);
    expect(result).toMatchObject({ slots: 2, contributions: 2, payments: 1 });
    expect(target.records("pools")[0].description).toBe("");
    expect(cloudinary.resource).toHaveBeenCalledWith(
      photo.publicId,
      expect.objectContaining({ cloud_name: "legacy", api_key: "old-test-key", resource_type: "raw", type: "upload" })
    );
    expect(cloudinary.upload).toHaveBeenCalledWith(
      photo.url,
      expect.objectContaining({ public_id: "legacy/legacy/proofs/receipt.pdf", resource_type: "raw", overwrite: true })
    );
    expect(cloudinary.config).toHaveBeenCalledWith({
      cloud_name: "current",
      api_key: "test-key",
      api_secret: "test-secret",
    });
    expect(target.records("invoices")).toHaveLength(2);
    expect(target.records("invoices")).toContainEqual(
      expect.objectContaining({
        type: "pool",
        invoiceData: expect.objectContaining({
          turnNumber: 1,
          senderMember: expect.any(Types.ObjectId),
          receiverMember: expect.any(Types.ObjectId),
        }),
        status: "partially_paid",
        remittedAmount: 40,
      })
    );
    expect(target.records("invoices")).toContainEqual(
      expect.objectContaining({
        type: "pool",
        invoiceData: expect.objectContaining({ turnNumber: 2 }),
        status: "pending",
        remittedAmount: 0,
      })
    );
    expect(target.records("transactions")).toHaveLength(1);
    const transaction = target.records("transactions")[0];
    expect(transaction.submittedAt).toEqual(date);
    expect(target.records("score_records")).toHaveLength(2);
    expect(target.records("trust_scores")).toHaveLength(2);
    expect(target.records("score_records")).toEqual(
      expect.arrayContaining([expect.objectContaining({ user: targetB, awardedTurns: [], missedTurns: [] })])
    );
    expect(transaction.proof).toBeInstanceOf(Types.ObjectId);
    expect(target.records("assets")).toEqual([
      expect.objectContaining({
        _id: transaction.proof,
        community: community.toString(),
        resourceType: "raw",
        fileSize: 456,
        mimeType: "application/pdf",
        usages: [{ entityName: "transaction", entityId: String(transaction._id), useCase: "proof" }],
      }),
    ]);
    expect(target.records("invoices")).toContainEqual(
      expect.objectContaining({ _id: target.records("transactions")[0].invoice })
    );
    expect(target.records("bank_account_histories")).toHaveLength(2);
    expect(target.records("pool_slots")).toContainEqual(
      expect.objectContaining({ position: 1, cycleState: expect.objectContaining({ state: "active" }) })
    );
    expect(await migratePool(legacy.connection, target.connection, source)).toMatchObject({ alreadyMigrated: true });
    expect(target.records("pools")).toHaveLength(1);
    expect(target.records("score_records")).toHaveLength(2);

    const paidTarget = newTarget();
    legacy.records("pools")[0].description = "Test";
    const payment = legacy.records("payments")[0];
    payment.amount = "100";
    await migratePool(legacy.connection, paidTarget.connection, source);
    expect(paidTarget.records("pools")[0].description).toBe("Test");
    expect(paidTarget.records("score_records")).toEqual(
      expect.arrayContaining([expect.objectContaining({ user: targetB, awardedTurns: [1] })])
    );
    expect(paidTarget.records("trust_scores")).toEqual(
      expect.arrayContaining([expect.objectContaining({ user: targetB, totalEarnedScore: expect.any(Types.Decimal128) })])
    );
    const paidScore = paidTarget
      .records("trust_scores")
      .find((score) => score.user instanceof Types.ObjectId && targetB.equals(score.user));
    expect(String(paidScore?.totalEarnedScore)).toBe("0.000666666667");

    const lateTarget = newTarget();
    payment.createdAt = new Date("2024-03-01T12:00:00Z");
    payment.updatedAt = new Date("2024-03-02T12:00:00Z");
    await migratePool(legacy.connection, lateTarget.connection, source);
    expect(lateTarget.records("score_records")).toEqual(
      expect.arrayContaining([expect.objectContaining({ user: targetB, awardedTurns: [], missedTurns: [1] })])
    );
    const lateScore = lateTarget
      .records("trust_scores")
      .find((score) => score.user instanceof Types.ObjectId && targetB.equals(score.user));
    expect(String(lateScore?.totalEarnedScore)).toBe("0");

    const contribution = legacy.records("contributions")[0];
    contribution.amount = "200";
    await expect(migratePool(legacy.connection, newTarget().connection, source)).rejects.toThrow(
      "amount differs from the pool amount"
    );
    contribution.amount = "100";
    payment.amount = "101";
    const failingTarget = newTarget();
    await expect(migratePool(legacy.connection, failingTarget.connection, source)).rejects.toThrow(
      "Payments exceed invoice amount"
    );
    expect(failingTarget.records("pools")).toHaveLength(0);
    expect(failingTarget.records("community_members")).toHaveLength(0);
    expect(failingTarget.records("bank_accounts")).toHaveLength(0);
    expect(failingTarget.records("legacy_migration_mappings")).toHaveLength(2);
  });
});
