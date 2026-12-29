import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createForPoolSlotTurn: vi.fn(), getAll: vi.fn() }));
vi.mock("../../db/repo/invoice.repo", () => ({
  InvoiceRepo: { createForPoolSlotTurn: mocks.createForPoolSlotTurn, getAll: mocks.getAll },
}));
vi.mock("@/modules/pools", () => ({ PoolSlotService: {} }));

import { PoolInvoiceService } from "../pool-invoice.service";

describe("pool invoice service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates pool invoices through the shared repository", async () => {
    const ctx = {} as never;
    const invoice = {
      type: "pool",
      invoiceData: { pool: "pool-1", poolSlot: "slot-1", turnNumber: 1, senderMember: "a", receiverMember: "b" },
    };
    mocks.createForPoolSlotTurn.mockResolvedValue({ id: "invoice-1" });
    const result = await PoolInvoiceService.createPoolStartInvoices(ctx, [invoice as never]);
    expect(mocks.createForPoolSlotTurn).toHaveBeenCalledWith(ctx, invoice);
    expect(result.data).toEqual(["invoice-1"]);
  });

  it("limits turn reads to pool invoices and passes the expected limit", async () => {
    mocks.getAll.mockResolvedValue({ data: [{ id: "invoice-1", status: "pending" }] });
    const result = await PoolInvoiceService.getPoolInvoicesByTurn({} as never, "pool-1", 2, 4);
    expect(mocks.getAll).toHaveBeenCalledWith(
      expect.anything(),
      { type: "pool", poolId: "pool-1", turnNumber: 2, page: 1, limit: 4 },
      { paginate: false }
    );
    expect(result.data).toEqual([{ id: "invoice-1", status: "pending" }]);
  });
});
