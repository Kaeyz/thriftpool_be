import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPoolByIdInCommunity: vi.fn(),
  getPoolById: vi.fn(),
  getPoolIdsByCommunity: vi.fn(),
  getSlotById: vi.fn(),
  getSlotByPosition: vi.fn(),
  getSlots: vi.fn(),
  createSlot: vi.fn(),
  updateSlot: vi.fn(),
  getCommunityMember: vi.fn(),
  getBankAccount: vi.fn(),
}));

vi.mock("../../db/repo/pool-slot.repo", () => ({
  PoolSlotRepo: {
    getById: mocks.getSlotById,
    getByPosition: mocks.getSlotByPosition,
    getAll: mocks.getSlots,
    create: mocks.createSlot,
    update: mocks.updateSlot,
  },
}));
vi.mock("../../db/repo/pool.repo", () => ({
  PoolRepo: {
    getByIdInCommunity: mocks.getPoolByIdInCommunity,
    getById: mocks.getPoolById,
    getIdsByCommunity: mocks.getPoolIdsByCommunity,
  },
}));
vi.mock("../pool.utils", () => ({
  PoolUtils: {
    validatePool: (pool: unknown) => pool,
    validatePoolIdFromSlot: () => "pool-id",
    isCurrentUserPoolOwner: () => true,
    isPoolOwner: () => true,
    validatePoolOwnerSlotAccount: vi.fn(),
    sanitizePoolSlot: (slot: unknown) => slot,
  },
}));
vi.mock("@/lib/helpers/subscription-limits", () => ({ assertPlanLimit: vi.fn() }));
vi.mock("@/modules/bank-accounts", () => ({ BankAccountService: { getBankAccount: mocks.getBankAccount } }));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: { getCommunityMemberById: mocks.getCommunityMember },
}));
vi.mock("@/modules/invoices", () => ({ PoolInvoiceService: {} }));
vi.mock("@/modules/notifications", () => ({ NotificationService: { createNotification: vi.fn() } }));
vi.mock("@/modules/transactions", () => ({ TransactionService: {} }));

import { PoolSlotService } from "../pool-slot.service";

const ctx = {
  requestSource: "web-app",
  community: { id: "community-id" },
  communityMember: { id: "pool-owner-member" },
  loggedInUser: { id: "owner-user" },
} as never;
const pool = {
  id: "pool-id",
  status: "initiated",
  currencyCode: "NGN",
  noOfSlots: 2,
  poolMembers: [{ role: "owner", member: { id: "pool-owner-member", user: { id: "owner-user" } } }],
};
const slotInput = { memberId: "pool-owner-member", position: 2, accountType: "bank_account", bankAccountId: "bank-id" };

describe("pool slot account validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPoolByIdInCommunity.mockResolvedValue(pool);
    mocks.getPoolById.mockResolvedValue(pool);
    mocks.getPoolIdsByCommunity.mockResolvedValue(["pool-id"]);
    mocks.getSlotByPosition.mockResolvedValue(null);
    mocks.getSlots.mockResolvedValue({ data: [], count: 0, page: 1, limit: 1 });
    mocks.getCommunityMember.mockResolvedValue({ data: { user: { id: "owner-user" } } });
    mocks.getBankAccount.mockResolvedValue({
      data: { user: "owner-user", accountDetail: { currencyCode: "EUR" } },
    });
  });

  it("rejects a wrong-currency account when creating the owner's slot", async () => {
    await expect(PoolSlotService.addNewSlot(ctx, "pool-id", slotInput as never)).rejects.toThrow(
      "Bank account currency must match the pool currency"
    );

    expect(mocks.createSlot).not.toHaveBeenCalled();
  });

  it("rejects a wrong-currency account when editing the owner's slot", async () => {
    mocks.getSlotById.mockResolvedValue({
      id: "slot-id",
      pool: { id: "pool-id" },
      slotOwner: { member: { id: "pool-owner-member" } },
    });

    await expect(PoolSlotService.updatePoolSlotMember(ctx, "slot-id", slotInput as never)).rejects.toThrow(
      "Bank account currency must match the pool currency"
    );

    expect(mocks.updateSlot).not.toHaveBeenCalled();
  });
});
