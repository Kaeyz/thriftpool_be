import { Types } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Transaction } from "../transaction.model";

const transaction = {
  ref: "TXN-test",
  invoice: "507f1f77bcf86cd799439011",
  amount: 10,
  currencyCode: "NGN",
};
const assetId = new Types.ObjectId();

describe("transaction proof", () => {
  afterEach(() => vi.restoreAllMocks());

  it("stores the proof as a single ObjectId", () => {
    const document = new Transaction({ ...transaction, proof: assetId.toString() });
    expect(document.validateSync()).toBeUndefined();
    expect(document.toObject().proof).toEqual(assetId);
  });

  it("allows a transaction without proof", () => {
    expect(new Transaction(transaction).validateSync()).toBeUndefined();
  });

  it("populates the proof when selected", async () => {
    vi.spyOn(Transaction.collection, "findOne").mockResolvedValueOnce(null);
    const query = Transaction.findOne({}).select({ proof: 1 });
    await query;

    expect(query.getPopulatedPaths()).toEqual(["proof"]);
  });
});
