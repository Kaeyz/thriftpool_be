import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createForPoolSlotTurn: vi.fn(),
  getAll: vi.fn(),
  getCommunityMemberById: vi.fn(),
  createNotification: vi.fn(),
}));
vi.mock("../../db/repo/invoice.repo", () => ({
  InvoiceRepo: { createForPoolSlotTurn: mocks.createForPoolSlotTurn, getAll: mocks.getAll },
}));
vi.mock("@/modules/pools", () => ({ PoolSlotService: {} }));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: { getCommunityMemberById: mocks.getCommunityMemberById },
}));
vi.mock("@/modules/notifications", () => ({
  NotificationService: { createNotification: mocks.createNotification },
}));

import { PoolInvoiceService } from "../pool-invoice.service";

describe("pool invoice service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates pool invoices through the shared repository", async () => {
    const ctx = {} as never;
    const dueDate = new Date("2026-03-01T00:00:00.000Z");
    const invoice = {
      type: "pool",
      amount: 25,
      currencyCode: "NGN",
      dueDate,
      invoiceData: { pool: "pool-1", poolSlot: "slot-1", turnNumber: 1, senderMember: "a", receiverMember: "b" },
    };
    mocks.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 1 });
    mocks.createForPoolSlotTurn.mockResolvedValue({ id: "invoice-1" });
    mocks.getCommunityMemberById.mockResolvedValue({ data: { user: { id: "payer-user" } } });
    const result = await PoolInvoiceService.createPoolStartInvoices(ctx, [invoice as never]);
    expect(mocks.createForPoolSlotTurn).toHaveBeenCalledWith(ctx, invoice);
    expect(result.data).toEqual(["invoice-1"]);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "payer-user",
        type: "invoice_created",
        data: expect.objectContaining({ invoiceId: "invoice-1", poolId: "pool-1", turnNumber: 1 }),
      })
    );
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
