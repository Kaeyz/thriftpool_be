import { describe, expect, it } from "vitest";
import { WalletAmountSchema, WalletSchema } from "../wallet.zod";

describe("wallet schemas", () => {
  it.each(["0", "9007199254740993", "9223372036854775807"])("accepts minor-unit amount %s", (amount) => {
    expect(WalletAmountSchema.safeParse(amount).success).toBe(true);
  });

  it.each(["-1", "1.5", "01", "9223372036854775808", "not-a-number", 10])("rejects invalid amount %s", (amount) => {
    expect(WalletAmountSchema.safeParse(amount).success).toBe(false);
  });

  it("requires only the reference matching the wallet type", () => {
    const wallet = {
      id: "wallet-id",
      ref: "WLT-test",
      currency: "NGN",
      balance: "0",
      status: "active",
      kyc: { data: [], isVerified: false },
      createdAt: "2026-01-15T00:00:00.000Z",
      updatedAt: "2026-01-15T00:00:00.000Z",
    };
    expect(WalletSchema.safeParse({ ...wallet, type: "user" }).success).toBe(false);
    expect(WalletSchema.safeParse({ ...wallet, type: "community" }).success).toBe(false);
    expect(WalletSchema.safeParse({ ...wallet, type: "platform", user: "user-id" }).success).toBe(false);
    expect(WalletSchema.safeParse({ ...wallet, type: "user", user: "user-id", community: "community-id" }).success).toBe(false);
  });
});
