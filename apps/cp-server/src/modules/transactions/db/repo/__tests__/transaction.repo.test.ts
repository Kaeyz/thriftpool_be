import { afterEach, describe, expect, it, vi } from "vitest";
import { Transaction } from "../../models/transaction.model";
import { TransactionRepo } from "../transaction.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

describe("TransactionRepo.hasUnsettledByInvoiceIds", () => {
  afterEach(() => vi.restoreAllMocks());

  it("checks all unresolved transaction states for the supplied invoices using the session", async () => {
    const findOne = vi.spyOn(Transaction, "findOne").mockResolvedValue(null as never);
    const ctx = { session: {} } as Ctx;

    await TransactionRepo.hasUnsettledByInvoiceIds(ctx, ["invoice-1", "invoice-2"]);

    expect(findOne).toHaveBeenCalledWith(
      {
        invoice: { $in: ["invoice-1", "invoice-2"] },
        status: { $in: ["pending", "awaiting_proof", "pending_approval"] },
      },
      { _id: 1 },
      { session: ctx.session }
    );
  });

  it("returns false without querying for an empty invoice list", async () => {
    const findOne = vi.spyOn(Transaction, "findOne");

    await expect(TransactionRepo.hasUnsettledByInvoiceIds({} as Ctx, [])).resolves.toBe(false);

    expect(findOne).not.toHaveBeenCalled();
  });
});
