import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createForPoolSlotTurn: vi.fn(),
  getAll: vi.fn(),
  update: vi.fn(),
  getCommunityMemberById: vi.fn(),
  createNotification: vi.fn(),
}));
vi.mock("../../db/repo/invoice.repo", () => ({
  InvoiceRepo: { createForPoolSlotTurn: mocks.createForPoolSlotTurn, getAll: mocks.getAll, update: mocks.update },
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
        message: "A pool contribution of 25 NGN is due by March 1, 2026.",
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

  it("finds invoices where the slot is either the payer or the recipient", async () => {
    const senderInvoice = {
      id: "sender-invoice",
      status: "pending",
      invoiceData: {
        senderMember: { id: "member-1" },
        receiverMember: { id: "member-2" },
        poolSlot: { id: "slot-1" },
        turnNumber: 1,
      },
    };
    const receiverInvoice = {
      id: "receiver-invoice",
      status: "partially_paid",
      invoiceData: {
        senderMember: { id: "member-2" },
        receiverMember: { id: "member-1" },
        poolSlot: { id: "slot-2" },
        turnNumber: 2,
      },
    };
    const otherSlotInvoice = {
      ...senderInvoice,
      id: "other-slot-invoice",
      invoiceData: { ...senderInvoice.invoiceData, poolSlot: { id: "slot-3" } },
    };
    const paidInvoice = { ...senderInvoice, id: "paid-invoice", status: "paid" };
    mocks.getAll.mockResolvedValue({
      data: [senderInvoice, receiverInvoice, otherSlotInvoice, paidInvoice],
      count: 4,
      page: 1,
      limit: 1,
    });

    const result = await PoolInvoiceService.getInvoicesForSlot({} as never, "pool-1", "slot-1", "member-1", 2);

    expect(result.data.map((invoice) => invoice.id)).toEqual(["sender-invoice", "receiver-invoice", "paid-invoice"]);
  });

  it("updates sender and receiver bank accounts on outstanding invoices for the selected slot", async () => {
    const senderInvoice = {
      id: "sender-invoice",
      status: "pending",
      invoiceData: {
        senderMember: { id: "member-1" },
        receiverMember: { id: "member-2" },
        poolSlot: { id: "slot-1" },
        turnNumber: 1,
      },
    };
    const receiverInvoice = {
      id: "receiver-invoice",
      status: "partially_paid",
      invoiceData: {
        senderMember: { id: "member-2" },
        receiverMember: { id: "member-1" },
        poolSlot: { id: "slot-2" },
        turnNumber: 2,
      },
    };
    mocks.getAll.mockResolvedValue({ data: [senderInvoice, receiverInvoice], count: 2, page: 1, limit: 1 });
    mocks.update.mockResolvedValue({ id: "updated-invoice" });

    const result = await PoolInvoiceService.updateOutstandingInvoicesForSlot(
      {} as never,
      "pool-1",
      "slot-1",
      "member-1",
      2,
      "bank_account" as never,
      "new-bank-account"
    );

    expect(mocks.update).toHaveBeenNthCalledWith(1, expect.anything(), "sender-invoice", {
      sender: { accountType: "bank_account", bankAccount: "new-bank-account" },
    });
    expect(mocks.update).toHaveBeenNthCalledWith(2, expect.anything(), "receiver-invoice", {
      receiver: { accountType: "bank_account", bankAccount: "new-bank-account" },
    });
    expect(result.data).toBe(2);
  });

  it("keeps the pool account as receiver when the pool owner switches their slot account", async () => {
    const contributionInvoice = {
      id: "contribution-invoice",
      status: "pending",
      invoiceData: {
        senderMember: { id: "member-2" },
        receiverMember: { id: "member-1" },
        poolSlot: { id: "slot-2" },
        turnNumber: 2,
      },
    };
    const payoutInvoice = {
      id: "payout-invoice",
      status: "pending",
      invoiceData: {
        senderMember: { id: "member-1" },
        receiverMember: { id: "member-1" },
        poolSlot: { id: "owner-slot" },
        turnNumber: 2,
      },
    };
    mocks.getAll.mockResolvedValue({ data: [contributionInvoice, payoutInvoice], count: 2, page: 1, limit: 1 });
    mocks.update.mockResolvedValue({ id: "updated-invoice" });

    await PoolInvoiceService.updateOutstandingInvoicesForSlot(
      {} as never,
      "pool-1",
      "owner-slot",
      "member-1",
      2,
      "bank_account" as never,
      "new-owner-slot-account",
      { accountType: "bank_account" as never, bankAccountId: "pool-account" }
    );

    expect(mocks.update).toHaveBeenCalledWith(expect.anything(), "contribution-invoice", {
      receiver: { accountType: "bank_account", bankAccount: "pool-account" },
    });
    expect(mocks.update).toHaveBeenCalledWith(expect.anything(), "payout-invoice", {
      receiver: { accountType: "bank_account", bankAccount: "new-owner-slot-account" },
    });
  });
});
