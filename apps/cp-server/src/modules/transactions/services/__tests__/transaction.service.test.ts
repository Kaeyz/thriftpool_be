import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  getById: vi.fn(),
  getAll: vi.fn(),
  getUnsettledAmountByInvoice: vi.fn(),
  hasUnsettledByInvoiceIds: vi.fn(),
  updateByStatus: vi.fn(),
  getPoolInvoice: vi.fn(),
  getPoolInvoiceIds: vi.fn(),
  getPoolInvoiceIdsByMembers: vi.fn(),
  getCommunityPoolIds: vi.fn(),
  getTrustScoringEnabled: vi.fn(),
  getCommunityMemberIdsByUser: vi.fn(),
  applyInvoiceRemittance: vi.fn(),
  recordTransaction: vi.fn(),
  sanitize: vi.fn((transaction) => transaction),
  createNotification: vi.fn(),
  getScoreRecord: vi.fn(),
  recordContribution: vi.fn(),
}));

vi.mock("../../db/repo/transaction.repo", () => ({
  TransactionRepo: {
    create: mocks.create,
    getById: mocks.getById,
    getAll: mocks.getAll,
    getUnsettledAmountByInvoice: mocks.getUnsettledAmountByInvoice,
    hasUnsettledByInvoiceIds: mocks.hasUnsettledByInvoiceIds,
    updateByStatus: mocks.updateByStatus,
  },
}));
vi.mock("../../common/transaction.utils", () => ({
  TransactionUtils: {
    sanitize: mocks.sanitize,
    validateTransaction: vi.fn((transaction) => transaction),
  },
}));
vi.mock("@/modules/invoices", () => ({
  InvoiceService: {
    getInvoice: mocks.getPoolInvoice,
    applyInvoiceRemittance: mocks.applyInvoiceRemittance,
  },
  PoolInvoiceService: {
    getInvoiceIdsByPools: mocks.getPoolInvoiceIds,
    getInvoiceIdsByMembers: mocks.getPoolInvoiceIdsByMembers,
  },
}));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: {
    getCommunityMemberIdsByUser: mocks.getCommunityMemberIdsByUser,
  },
}));
vi.mock("@/modules/pools", () => ({
  PoolService: {
    getCommunityPoolIds: mocks.getCommunityPoolIds,
    getTrustScoringEnabled: mocks.getTrustScoringEnabled,
  },
}));
vi.mock("@/modules/bank-account-history", () => ({
  BankAccountHistoryService: {
    recordTransaction: mocks.recordTransaction,
  },
}));
vi.mock("@/modules/trust-scores", () => ({
  TrustScoreService: {
    getScoreRecord: mocks.getScoreRecord,
    recordContribution: mocks.recordContribution,
  },
}));
vi.mock("@/modules/notifications", () => ({
  NotificationService: { createNotification: mocks.createNotification },
}));
import { TransactionService } from "../transaction.service";

const invoice = {
  id: "invoice-1",
  amount: 100,
  remittedAmount: 20,
  status: "partially_paid",
  currencyCode: "NGN",
  invoiceData: {
    senderMember: { id: "sender-member", user: { id: "sender-user" } },
    receiverMember: { id: "receiver-member", user: { id: "receiver-user" } },
  },
  sender: {
    accountType: "bank_account",
    bankAccount: { id: "sender-bank-account" },
  },
  receiver: {
    accountType: "bank_account",
    bankAccount: { id: "receiver-bank-account" },
  },
};

describe("TransactionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers an external-account payment awaiting proof using invoice parties", async () => {
    const transaction = { id: "transaction-1", status: "awaiting_proof" };
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    mocks.getUnsettledAmountByInvoice.mockResolvedValue(10);
    mocks.create.mockResolvedValue(transaction);

    const result = await TransactionService.registerTransaction({ communityMember: { id: "sender-member" } } as never, {
      invoice: "invoice-1",
      amount: 70,
    });

    expect(mocks.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        invoice: "invoice-1",
        fromBankAccount: "sender-bank-account",
        toBankAccount: "receiver-bank-account",
        amount: 70,
        currencyCode: "NGN",
        status: "awaiting_proof",
      })
    );
    expect(result.data).toBe(transaction);
  });

  it("notifies the receiver when a registered payment is ready for approval", async () => {
    const transaction = { id: "transaction-1", status: "pending_approval" };
    mocks.getPoolInvoice.mockResolvedValue({
      data: { ...invoice, receiver: { ...invoice.receiver, accountType: "cash" } },
    });
    mocks.getUnsettledAmountByInvoice.mockResolvedValue(0);
    mocks.create.mockResolvedValue(transaction);

    await TransactionService.registerTransaction({ communityMember: { id: "sender-member" } } as never, {
      invoice: "invoice-1",
      amount: 25,
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "receiver-user",
        type: "transaction_approval_requested",
        data: { transactionId: "transaction-1", invoiceId: "invoice-1", status: "pending_approval" },
      })
    );
  });

  it("rounds the remaining invoice balance to two decimal places", async () => {
    mocks.getPoolInvoice.mockResolvedValue({ data: { ...invoice, amount: 0.3, remittedAmount: 0 } });
    mocks.getUnsettledAmountByInvoice.mockResolvedValue(0.2);
    mocks.create.mockResolvedValue({ id: "transaction-1", status: "awaiting_proof" });

    await TransactionService.registerTransaction({ communityMember: { id: "sender-member" } } as never, {
      invoice: "invoice-1",
      amount: 0.1,
    });

    expect(mocks.create).toHaveBeenCalled();
  });

  it("rejects payments that exceed the remaining invoice balance", async () => {
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    mocks.getUnsettledAmountByInvoice.mockResolvedValue(10);

    await expect(
      TransactionService.registerTransaction({ communityMember: { id: "sender-member" } } as never, {
        invoice: "invoice-1",
        amount: 71,
      })
    ).rejects.toThrow("Transaction amount exceeds the invoice's remaining balance");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("records the submission time when proof is submitted", async () => {
    mocks.getById.mockResolvedValue({ id: "transaction-1", invoice: "invoice-1", status: "awaiting_proof" });
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    mocks.updateByStatus.mockResolvedValue({ id: "transaction-1", status: "pending_approval" });

    await TransactionService.submitTransactionProof(
      { communityMember: { id: "sender-member" } } as never,
      "transaction-1",
      "proof-1"
    );

    expect(mocks.updateByStatus).toHaveBeenCalledWith(
      expect.anything(),
      "transaction-1",
      "awaiting_proof",
      expect.objectContaining({ proof: "proof-1", submittedAt: expect.any(Date) })
    );
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "receiver-user",
        type: "transaction_approval_requested",
        data: expect.objectContaining({ transactionId: "transaction-1", invoiceId: "invoice-1" }),
      })
    );
  });

  it("rejects registration by someone other than the nested sender member", async () => {
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    await expect(
      TransactionService.registerTransaction({ communityMember: { id: "receiver-member" } } as never, {
        invoice: "invoice-1",
        amount: 10,
      })
    ).rejects.toThrow("Only the invoice sender");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("scopes community transaction filters to invoices visible to the current member", async () => {
    mocks.getCommunityPoolIds.mockResolvedValue({ data: ["pool-1"] });
    mocks.getPoolInvoiceIds.mockResolvedValue({ data: ["invoice-1", "invoice-2"] });
    mocks.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });

    await TransactionService.getTransactions({ communityMember: { id: "member-1", role: "member" } } as never, {
      page: 1,
      limit: 10,
      invoiceIds: "invoice-1,invoice-3",
    });

    expect(mocks.getPoolInvoiceIds).toHaveBeenCalledWith(expect.anything(), ["pool-1"], "member-1", undefined);
    expect(mocks.getAll).toHaveBeenCalledWith(expect.anything(), {
      page: 1,
      limit: 10,
      invoiceIds: ["invoice-1"],
    });
  });

  it("scopes community transactions to the requested pool and slot", async () => {
    mocks.getCommunityPoolIds.mockResolvedValue({ data: ["pool-1", "pool-2"] });
    mocks.getPoolInvoiceIds.mockResolvedValue({ data: ["invoice-2"] });
    mocks.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });

    await TransactionService.getTransactions({ communityMember: { id: "admin-1", role: "admin" } } as never, {
      page: 1,
      limit: 10,
      poolId: "pool-2",
      poolSlotId: "slot-2",
    });

    expect(mocks.getPoolInvoiceIds).toHaveBeenCalledWith(expect.anything(), ["pool-2"], undefined, "slot-2");
    expect(mocks.getAll).toHaveBeenCalledWith(expect.anything(), {
      page: 1,
      limit: 10,
      poolId: "pool-2",
      poolSlotId: "slot-2",
      invoiceIds: ["invoice-2"],
    });
  });

  it("returns current-user transactions across all communities", async () => {
    mocks.getCommunityMemberIdsByUser.mockResolvedValue({ data: ["member-1", "member-2"] });
    mocks.getPoolInvoiceIdsByMembers.mockResolvedValue({ data: ["invoice-1", "invoice-2"] });
    mocks.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });

    await TransactionService.getMyTransactions({ loggedInUser: { id: "user-1" } } as never, {
      page: 1,
      limit: 10,
      status: "completed",
    });

    expect(mocks.getCommunityMemberIdsByUser).toHaveBeenCalledWith(expect.anything(), "user-1");
    expect(mocks.getPoolInvoiceIdsByMembers).toHaveBeenCalledWith(expect.anything(), ["member-1", "member-2"]);
    expect(mocks.getAll).toHaveBeenCalledWith(expect.anything(), {
      page: 1,
      limit: 10,
      status: "completed",
      invoiceIds: ["invoice-1", "invoice-2"],
    });
  });

  it("checks all relevant invoices for unresolved transactions", async () => {
    mocks.hasUnsettledByInvoiceIds.mockResolvedValue(true);

    const result = await TransactionService.hasUnsettledTransactionsForInvoices({} as never, ["invoice-1", "invoice-2"]);

    expect(mocks.hasUnsettledByInvoiceIds).toHaveBeenCalledWith(expect.anything(), ["invoice-1", "invoice-2"]);
    expect(result.data).toBe(true);
  });

  it("records both account histories after the receiver approves", async () => {
    const transaction = {
      id: "transaction-1",
      invoice: "invoice-1",
      amount: 30,
      status: "pending_approval",
      proof: {
        id: "asset-id",
        provider: "cloudinary",
        filePath: "proof-1",
        fileName: "receipt.pdf",
        url: "https://example.com/receipt.pdf",
      },
    };
    const completed = { ...transaction, status: "completed", completedAt: new Date() };
    mocks.getById.mockResolvedValue(transaction);
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    mocks.updateByStatus.mockResolvedValue(completed);
    mocks.applyInvoiceRemittance.mockResolvedValue({ data: { id: invoice.id, status: "partially_paid" } });
    mocks.recordTransaction.mockResolvedValue({ data: [] });

    await TransactionService.decideTransaction({ communityMember: { id: "receiver-member" } } as never, "transaction-1", {
      decision: "approve",
    });

    expect(mocks.applyInvoiceRemittance).toHaveBeenCalledWith(expect.anything(), "invoice-1", "transaction-1", 30);
    expect(mocks.recordTransaction).toHaveBeenCalledWith(expect.anything(), completed);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "sender-user",
        type: "transaction_approved",
        data: { transactionId: "transaction-1", invoiceId: "invoice-1", status: "completed" },
      })
    );
    expect(mocks.recordContribution).not.toHaveBeenCalled();
  });

  it("notifies the payer when their payment is rejected", async () => {
    mocks.getById.mockResolvedValue({
      id: "transaction-1",
      invoice: "invoice-1",
      status: "pending_approval",
    });
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    mocks.updateByStatus.mockResolvedValue({ id: "transaction-1", status: "rejected" });

    await TransactionService.decideTransaction({ communityMember: { id: "receiver-member" } } as never, "transaction-1", {
      decision: "reject",
      rejectionReason: "Invalid proof",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "sender-user",
        type: "transaction_rejected",
        data: { transactionId: "transaction-1", invoiceId: "invoice-1", status: "rejected" },
      })
    );
  });

  it.each([
    ["on time", "2026-01-10T00:00:00.000Z", true],
    ["late", "2026-01-10T00:00:00.001Z", false],
  ])("scores a fully approved payment submitted %s", async (_label, submittedAt, onTime) => {
    const transaction = { id: "transaction-1", invoice: "invoice-1", amount: 100, status: "pending_approval", proof: "proof" };
    const scoredInvoice = {
      ...invoice,
      dueDate: "2026-01-10T00:00:00.000Z",
      invoiceData: { ...invoice.invoiceData, poolSlot: { id: "slot-1" }, turnNumber: 2 },
    };
    mocks.getById.mockResolvedValue(transaction);
    mocks.getPoolInvoice.mockResolvedValue({ data: scoredInvoice });
    mocks.updateByStatus.mockResolvedValue({ ...transaction, status: "completed" });
    mocks.applyInvoiceRemittance.mockResolvedValue({ data: { ...scoredInvoice, status: "paid" } });
    mocks.getScoreRecord.mockResolvedValue({ data: { memberId: "sender-member" } });
    mocks.getAll.mockResolvedValue({ data: [{ submittedAt }], count: 1 });
    mocks.recordTransaction.mockResolvedValue({ data: [] });

    await TransactionService.decideTransaction({ communityMember: { id: "receiver-member" } } as never, "transaction-1", {
      decision: "approve",
    });

    expect(mocks.recordContribution).toHaveBeenCalledWith(expect.anything(), {
      poolSlotId: "slot-1",
      memberId: "sender-member",
      turn: 2,
      onTime,
    });
  });

  it("does not award points when any approved partial payment was submitted late", async () => {
    const transaction = { id: "transaction-1", invoice: "invoice-1", amount: 50, status: "pending_approval", proof: "proof" };
    const scoredInvoice = {
      ...invoice,
      dueDate: "2026-01-10T00:00:00.000Z",
      invoiceData: { ...invoice.invoiceData, poolSlot: { id: "slot-1" }, turnNumber: 2 },
    };
    mocks.getById.mockResolvedValue(transaction);
    mocks.getPoolInvoice.mockResolvedValue({ data: scoredInvoice });
    mocks.updateByStatus.mockResolvedValue({ ...transaction, status: "completed" });
    mocks.applyInvoiceRemittance.mockResolvedValue({ data: { ...scoredInvoice, status: "paid" } });
    mocks.getScoreRecord.mockResolvedValue({ data: { memberId: "sender-member" } });
    mocks.getAll.mockResolvedValue({
      data: [{ submittedAt: "2026-01-09T00:00:00.000Z" }, { submittedAt: "2026-01-11T00:00:00.000Z" }],
    });
    await TransactionService.decideTransaction({ communityMember: { id: "receiver-member" } } as never, "transaction-1", {
      decision: "approve",
    });
    expect(mocks.recordContribution).toHaveBeenCalledWith(expect.anything(), {
      poolSlotId: "slot-1",
      memberId: "sender-member",
      turn: 2,
      onTime: false,
    });
  });

  it.each(["recipient-member", "sender-member"])("does not score a pool-account payout for %s", async (slotMember) => {
    const transaction = { id: "transaction-1", invoice: "invoice-1", amount: 100, status: "pending_approval", proof: "proof" };
    const payout = {
      ...invoice,
      invoiceData: { ...invoice.invoiceData, poolSlot: { id: "slot-1" }, turnNumber: 1 },
    };
    mocks.getById.mockResolvedValue(transaction);
    mocks.getPoolInvoice.mockResolvedValue({ data: payout });
    mocks.updateByStatus.mockResolvedValue({ ...transaction, status: "completed" });
    mocks.applyInvoiceRemittance.mockResolvedValue({ data: { ...payout, status: "paid" } });
    mocks.getScoreRecord.mockResolvedValue({ data: { memberId: slotMember, excludedTurn: 1 } });
    await TransactionService.decideTransaction({ communityMember: { id: "receiver-member" } } as never, "transaction-1", {
      decision: "approve",
    });
    expect(mocks.recordContribution).not.toHaveBeenCalled();
    expect(mocks.getAll).not.toHaveBeenCalled();
  });

  it.each([
    ["legacy", false],
    ["tracked", true],
  ])("handles a missing score record for a %s pool", async (_label, tracked) => {
    const transaction = { id: "transaction-1", invoice: "invoice-1", amount: 100, status: "pending_approval", proof: "proof" };
    const scoredInvoice = {
      ...invoice,
      invoiceData: { ...invoice.invoiceData, pool: "pool-1", poolSlot: { id: "slot-1" }, turnNumber: 2 },
    };
    mocks.getById.mockResolvedValue(transaction);
    mocks.getPoolInvoice.mockResolvedValue({ data: scoredInvoice });
    mocks.updateByStatus.mockResolvedValue({ ...transaction, status: "completed" });
    mocks.applyInvoiceRemittance.mockResolvedValue({ data: { ...scoredInvoice, status: "paid" } });
    mocks.getScoreRecord.mockResolvedValue({ data: null });
    mocks.getTrustScoringEnabled.mockResolvedValue({ data: tracked });
    const decision = TransactionService.decideTransaction(
      { communityMember: { id: "receiver-member" } } as never,
      "transaction-1",
      { decision: "approve" }
    );
    if (tracked) {
      await expect(decision).rejects.toThrow("Pool score record is missing");
      expect(mocks.recordTransaction).not.toHaveBeenCalled();
    } else {
      await expect(decision).resolves.toBeDefined();
      expect(mocks.recordContribution).not.toHaveBeenCalled();
    }
  });

  it("allows only the invoice receiver to decide", async () => {
    mocks.getById.mockResolvedValue({
      id: "transaction-1",
      invoice: "invoice-1",
      status: "pending_approval",
    });
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });

    await expect(
      TransactionService.decideTransaction({ communityMember: { id: "sender-member" } } as never, "transaction-1", {
        decision: "reject",
        rejectionReason: "Invalid proof",
      })
    ).rejects.toThrow("Only the invoice receiver can decide this transaction");
    expect(mocks.updateByStatus).not.toHaveBeenCalled();
  });

  it("rejects approval if applying the invoice remittance fails", async () => {
    const transaction = {
      id: "transaction-1",
      invoice: "invoice-1",
      amount: 30,
      status: "pending_approval",
      proof: {
        id: "asset-id",
        provider: "cloudinary",
        filePath: "proof-1",
        fileName: "receipt.pdf",
        url: "https://example.com/receipt.pdf",
      },
    };
    mocks.getById.mockResolvedValue(transaction);
    mocks.getPoolInvoice.mockResolvedValue({ data: invoice });
    mocks.updateByStatus.mockResolvedValue({ ...transaction, status: "completed" });
    mocks.applyInvoiceRemittance.mockResolvedValue({ data: null });
    await expect(
      TransactionService.decideTransaction({ communityMember: { id: "receiver-member" } } as never, "transaction-1", {
        decision: "approve",
      })
    ).rejects.toThrow("Transaction amount exceeds the invoice's remaining balance");
    expect(mocks.recordTransaction).not.toHaveBeenCalled();
  });
});
