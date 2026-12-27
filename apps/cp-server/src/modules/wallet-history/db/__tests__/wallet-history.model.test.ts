import { describe, expect, it } from "vitest";
import { WalletHistorySchema } from "../../zod/wallet-history.zod";
import { WalletHistory } from "../wallet-history.model";

const id = "507f1f77bcf86cd799439011";
const history = {
  wallet: id,
  type: "credit",
  amount: 9007199254740993n,
  balanceAfter: 9007199254740993n,
  reason: "Deposit",
  reference: "deposit-1",
  createdAt: new Date("2026-01-15T00:00:00.000Z"),
};

describe("wallet history model", () => {
  it("serializes history amounts without losing precision", () => {
    const entry = new WalletHistory(history);
    expect(entry.validateSync()).toBeUndefined();
    const json: unknown = JSON.parse(JSON.stringify(entry));
    expect(WalletHistorySchema.parse(json)).toMatchObject({
      wallet: id,
      amount: "9007199254740993",
      balanceAfter: "9007199254740993",
    });
  });

  it.each([
    { amount: 0n },
    { amount: -1n },
    { amount: 9223372036854775808n },
    { balanceAfter: -1n },
    { balanceAfter: Number.MAX_SAFE_INTEGER + 1 },
    { reference: " " },
  ])("rejects invalid history data %o", (invalid) => {
    expect(new WalletHistory({ ...history, ...invalid }).validateSync()).toBeDefined();
  });

  it("enforces a unique reference per wallet", () => {
    expect(WalletHistory.schema.indexes()).toContainEqual([
      { wallet: 1, reference: 1 },
      expect.objectContaining({ unique: true }),
    ]);
  });

  it("does not allow modifying an existing ledger entry", () => {
    const entry = WalletHistory.hydrate(history);
    entry.set({ amount: 1n, reference: "other-reference" });
    expect(entry.amount).toBe(history.amount);
    expect(entry.reference).toBe(history.reference);
  });
});
