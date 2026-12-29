import { describe, expect, it } from "vitest";
import { WalletSchema } from "../../zod/wallet.zod";
import { Wallet } from "../wallet.model";

const id = "507f1f77bcf86cd799439011";
const now = new Date("2026-01-15T00:00:00.000Z");

describe("wallet model", () => {
  it("defaults KYC to unverified and preserves supplied data", () => {
    const wallet = new Wallet({ ref: "WLT-test", type: "platform", currency: "NGN", createdAt: now, updatedAt: now });
    expect(wallet.kyc.isVerified).toBe(false);
    expect(wallet.kyc.data).toHaveLength(0);

    wallet.kyc.data.push({ key: "document", value: "example" });
    const json: unknown = JSON.parse(JSON.stringify(wallet));
    const kyc = WalletSchema.parse(json).kyc;
    expect(kyc).toEqual({
      data: [{ id: expect.any(String), key: "document", value: "example" }],
      isVerified: false,
    });
  });

  it.each([{ type: "user", user: id }, { type: "community", community: id }, { type: "platform" }])(
    "serializes $type wallets with minor-unit balances",
    (owner) => {
      const wallet = new Wallet({
        ...owner,
        ref: "WLT-test",
        currency: "NGN",
        balance: 9007199254740993n,
        createdAt: now,
        updatedAt: now,
      });
      expect(wallet.validateSync()).toBeUndefined();
      const json: unknown = JSON.parse(JSON.stringify(wallet));
      expect(WalletSchema.parse(json)).toMatchObject({ ...owner, balance: "9007199254740993", status: "active" });
    }
  );

  it.each([
    { owner: { type: "user" }, field: "user" },
    { owner: { type: "community" }, field: "community" },
    { owner: { type: "platform", user: id }, field: "user" },
    { owner: { type: "platform", community: id }, field: "community" },
    { owner: { type: "user", user: id, community: id }, field: "community" },
  ])("rejects invalid owner references in wallet responses $owner", ({ owner, field }) => {
    const wallet = new Wallet({ ...owner, ref: "WLT-test", currency: "NGN", createdAt: now, updatedAt: now });
    const result = WalletSchema.safeParse(JSON.parse(JSON.stringify(wallet)));
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.some((issue) => issue.path.includes(field))).toBe(true);
  });

  it.each([-1n, 9223372036854775808n, Number.MAX_SAFE_INTEGER + 1])("rejects invalid balance %s", (balance) => {
    const wallet = new Wallet({ ref: "WLT-test", type: "platform", currency: "NGN", balance });
    expect(wallet.validateSync()?.errors).toHaveProperty("balance");
  });

  it("defines one wallet per owner and currency", () => {
    expect(Wallet.schema.indexes()).toContainEqual([
      { user: 1, currency: 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { type: "user" } }),
    ]);
    expect(Wallet.schema.indexes()).toContainEqual([
      { community: 1, currency: 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { type: "community" } }),
    ]);
    expect(Wallet.schema.indexes()).toContainEqual([
      { type: 1, currency: 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { type: "platform" } }),
    ]);
  });

  it("prevents changing the owner and currency of an existing wallet", () => {
    const wallet = Wallet.hydrate({
      ref: "WLT-existing",
      type: "user",
      user: id,
      currency: "NGN",
      balance: 0n,
      status: "active",
    });
    wallet.set({ ref: "WLT-changed", type: "platform", user: undefined, currency: "USD" });
    expect(wallet.ref).toBe("WLT-existing");
    expect(wallet.type).toBe("user");
    expect(wallet.user?.toString()).toBe(id);
    expect(wallet.currency).toBe("NGN");
  });

  it("enforces unique wallet references", () => {
    expect(Wallet.schema.indexes()).toContainEqual([{ ref: 1 }, expect.objectContaining({ unique: true })]);
  });
});
