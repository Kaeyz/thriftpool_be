import { describe, expect, it } from "vitest";
import { Wallet } from "../../db/wallet.model";
import { WalletSchema } from "../../zod/wallet.zod";
import { WalletUtils } from "../wallet.utils";

describe("WalletUtils.sanitize", () => {
  it("returns a schema-compatible wallet with string amounts and dates", () => {
    const now = new Date("2026-01-15T00:00:00.000Z");
    const wallet = new Wallet({
      ref: "WLT-test",
      type: "user",
      user: "507f1f77bcf86cd799439011",
      currency: "NGN",
      balance: 9007199254740993n,
      kyc: { data: [{ key: "document", value: "example" }] },
      createdAt: now,
      updatedAt: now,
    });

    const result = WalletUtils.sanitize(wallet);

    expect(WalletSchema.parse(result)).toEqual(result);
    expect(result).toMatchObject({
      user: "507f1f77bcf86cd799439011",
      balance: "9007199254740993",
      createdAt: now.toISOString(),
      kyc: { isVerified: false, data: [{ id: expect.any(String), key: "document", value: "example" }] },
    });
  });

  it.each([{ type: "community", community: "507f1f77bcf86cd799439011" }, { type: "platform" }])(
    "serializes a $type wallet",
    (owner) => {
      const now = new Date("2026-01-15T00:00:00.000Z");
      const wallet = new Wallet({ ...owner, ref: "WLT-test", currency: "NGN", createdAt: now, updatedAt: now });
      const result = WalletUtils.sanitize(wallet);

      expect(WalletSchema.parse(result)).toEqual(result);
      expect(result).toMatchObject({ ...owner, balance: "0", createdAt: now.toISOString(), updatedAt: now.toISOString() });
    }
  );
});
