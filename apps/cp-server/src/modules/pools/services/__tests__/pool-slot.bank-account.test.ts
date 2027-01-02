import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  updateSlot: vi.fn(),
  getPool: vi.fn(),
  validatePoolOwnerSlotAccount: vi.fn(),
  getPoolAccountInfo: vi.fn(),
  getBankAccount: vi.fn(),
  getInvoicesForSlot: vi.fn(),
  updateOutstandingInvoicesForSlot: vi.fn(),
  hasUnsettledTransactionsForInvoices: vi.fn(),
  createNotification: vi.fn(),
}));

vi.mock("../../db/repo/pool-slot.repo", () => ({
  PoolSlotRepo: { getById: mocks.getById, update: mocks.updateSlot },
}));
vi.mock("../../db/repo/pool.repo", () => ({ PoolRepo: { getById: mocks.getPool } }));
vi.mock("../pool.utils", () => ({
  PoolUtils: {
    validatePoolIdFromSlot: vi.fn(() => "pool-id"),
    validatePool: vi.fn((pool: unknown) => pool),
    validatePoolOwnerSlotAccount: mocks.validatePoolOwnerSlotAccount,
    getPoolAccountInfo: mocks.getPoolAccountInfo,
    sanitizePoolSlot: vi.fn((slot: unknown) => slot),
  },
}));
vi.mock("@/modules/bank-accounts", () => ({ BankAccountService: { getBankAccount: mocks.getBankAccount } }));
vi.mock("@/modules/community-members", () => ({ CommunityMemberService: {} }));
vi.mock("@/modules/invoices", () => ({
  PoolInvoiceService: {
    getInvoicesForSlot: mocks.getInvoicesForSlot,
    updateOutstandingInvoicesForSlot: mocks.updateOutstandingInvoicesForSlot,
  },
}));
vi.mock("@/modules/notifications", () => ({
  NotificationService: { createNotification: mocks.createNotification },
}));
vi.mock("@/modules/transactions", () => ({
  TransactionService: { hasUnsettledTransactionsForInvoices: mocks.hasUnsettledTransactionsForInvoices },
}));

import { PoolSlotService } from "../pool-slot.service";

const ctx = { communityMember: { id: "member-id" } } as never;
const slot = {
  id: "slot-id",
  pool: { id: "pool-id" },
  position: 2,
  slotOwner: { member: { id: "member-id", user: { id: "member-user" } } },
};
const pool = {
  id: "pool-id",
  name: "Savings",
  status: "ongoing",
  currencyCode: "NGN",
  poolMembers: [{ role: "owner", member: { user: { id: "owner-user" } } }],
};
const paymentInfo = { accountType: "bank_account", bankAccountId: "new-bank-account" } as never;

describe("PoolSlotService.switchBankAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validatePoolOwnerSlotAccount.mockImplementation(() => undefined);
    mocks.getById.mockResolvedValue(slot);
    mocks.getPool.mockResolvedValue(pool);
    mocks.getBankAccount.mockResolvedValue({ data: { user: "member-user", accountDetail: { currencyCode: "NGN" } } });
    mocks.getInvoicesForSlot.mockResolvedValue({ data: [{ id: "invoice-1" }] });
    mocks.hasUnsettledTransactionsForInvoices.mockResolvedValue({ data: false });
    mocks.updateSlot.mockResolvedValue(slot);
    mocks.updateOutstandingInvoicesForSlot.mockResolvedValue({ data: 1 });
  });

  it("updates the slot and its outstanding invoices after all transactions resolve", async () => {
    await PoolSlotService.switchBankAccount(ctx, "slot-id", paymentInfo);

    expect(mocks.updateSlot).toHaveBeenCalledWith(ctx, "slot-id", {
      paymentInfo: { accountType: "bank_account", bankAccount: "new-bank-account" },
    });
    expect(mocks.updateOutstandingInvoicesForSlot).toHaveBeenCalledWith(
      ctx,
      "pool-id",
      "slot-id",
      "member-id",
      2,
      "bank_account",
      "new-bank-account",
      undefined
    );
    expect(mocks.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "owner-user",
        type: "pool_slot_bank_account_updated",
        data: { poolId: "pool-id", poolSlotId: "slot-id" },
      })
    );
  });

  it("blocks switching while the slot has an unresolved transaction", async () => {
    mocks.hasUnsettledTransactionsForInvoices.mockResolvedValue({ data: true });

    await expect(PoolSlotService.switchBankAccount(ctx, "slot-id", paymentInfo)).rejects.toThrow(
      "Resolve all pending transactions for this slot before switching its bank account"
    );

    expect(mocks.updateSlot).not.toHaveBeenCalled();
    expect(mocks.updateOutstandingInvoicesForSlot).not.toHaveBeenCalled();
  });

  it("rejects using the pool account for the pool owner's slot", async () => {
    mocks.validatePoolOwnerSlotAccount.mockImplementation(() => {
      throw new Error("Pool owner's slot account cannot be the same as the pool account");
    });
    await expect(PoolSlotService.switchBankAccount(ctx, "slot-id", paymentInfo)).rejects.toThrow(
      "Pool owner's slot account cannot be the same as the pool account"
    );

    expect(mocks.getInvoicesForSlot).not.toHaveBeenCalled();
    expect(mocks.updateSlot).not.toHaveBeenCalled();
  });

  it("keeps the pool account as the receiver when the pool owner switches their slot account", async () => {
    mocks.getPool.mockResolvedValue({
      ...pool,
      paymentMode: "via_pool_account",
      poolMembers: [{ role: "owner", member: { id: "member-id", user: { id: "member-user" } } }],
    });
    mocks.getPoolAccountInfo.mockReturnValue({
      member: "member-id",
      accountType: "bank_account",
      bankAccount: "pool-bank-account",
    });

    await PoolSlotService.switchBankAccount(ctx, "slot-id", paymentInfo);

    expect(mocks.updateOutstandingInvoicesForSlot).toHaveBeenCalledWith(
      ctx,
      "pool-id",
      "slot-id",
      "member-id",
      2,
      "bank_account",
      "new-bank-account",
      { accountType: "bank_account", bankAccountId: "pool-bank-account" }
    );
  });

  it("rejects a bank account that does not belong to the slot owner", async () => {
    mocks.getBankAccount.mockResolvedValue({
      data: { user: "another-user", accountDetail: { currencyCode: "NGN" } },
    });

    await expect(PoolSlotService.switchBankAccount(ctx, "slot-id", paymentInfo)).rejects.toThrow(
      "Bank account must belong to the slot owner"
    );

    expect(mocks.updateSlot).not.toHaveBeenCalled();
  });

  it("rejects a bank account whose currency does not match the pool", async () => {
    mocks.getBankAccount.mockResolvedValue({
      data: { user: "member-user", accountDetail: { currencyCode: "EUR" } },
    });

    await expect(PoolSlotService.switchBankAccount(ctx, "slot-id", paymentInfo)).rejects.toThrow(
      "Bank account currency must match the pool currency"
    );

    expect(mocks.getInvoicesForSlot).not.toHaveBeenCalled();
    expect(mocks.updateSlot).not.toHaveBeenCalled();
  });

  it("allows only the assigned slot owner to switch the bank account", async () => {
    await expect(
      PoolSlotService.switchBankAccount({ communityMember: { id: "another-member" } } as never, "slot-id", paymentInfo)
    ).rejects.toThrow("Pool slot is not assigned to the current user");

    expect(mocks.getPool).not.toHaveBeenCalled();
  });
});
