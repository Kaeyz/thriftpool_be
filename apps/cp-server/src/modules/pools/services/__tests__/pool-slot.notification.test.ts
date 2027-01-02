import { beforeEach, describe, expect, it, vi } from "vitest";
import { PoolSlotRepo } from "../../db/repo/pool-slot.repo";
import { PoolRepo } from "../../db/repo/pool.repo";
import { PoolSlotService } from "../pool-slot.service";
import { BankAccountService } from "@/modules/bank-accounts";
import { NotificationService } from "@/modules/notifications";

vi.mock("../../db/repo/pool-slot.repo");
vi.mock("../../db/repo/pool.repo");
vi.mock("../pool.utils", () => ({
  PoolUtils: {
    validatePoolIdFromSlot: () => "pool-id",
    validatePool: vi.fn((pool: unknown) => pool),
    validatePoolOwnerSlotAccount: vi.fn(),
    sanitizePoolSlot: (slot: unknown) => slot,
  },
}));
vi.mock("@/modules/bank-accounts", () => ({ BankAccountService: { getBankAccount: vi.fn() } }));
vi.mock("@/modules/community-members", () => ({ CommunityMemberService: {} }));
vi.mock("@/modules/notifications", () => ({ NotificationService: { createNotification: vi.fn() } }));

const ctx = { requestSource: "web-app", communityMember: { id: "member-id" } } as never;
const slot = {
  id: "slot-id",
  slotOwner: { member: { id: "member-id", user: { id: "member-user", firstName: "Jane", lastName: "Doe" } }, status: "pending" },
};
const pool = {
  id: "pool-id",
  name: "Savings",
  currencyCode: "NGN",
  poolMembers: [{ role: "owner", member: { user: { id: "owner-user" } } }],
};

describe("pool slot notifications", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(PoolSlotRepo.getById).mockResolvedValue(slot as never);
    vi.mocked(PoolSlotRepo.update).mockResolvedValue(slot as never);
    vi.mocked(PoolSlotRepo.getOtherSlotForMember).mockResolvedValue(null);
    vi.mocked(PoolRepo.getById).mockResolvedValue(pool as never);
    vi.mocked(BankAccountService.getBankAccount).mockResolvedValue({
      data: { user: "member-user", accountDetail: { currencyCode: "NGN" } },
    } as never);
  });

  it("notifies the slot owner when confirmation is requested", async () => {
    await PoolSlotService.confirmPoolSlot(ctx, "slot-id");
    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "member-user",
        namespace: "web-app",
        type: "pool_slot_confirmation_requested",
        data: { poolId: "pool-id", poolSlotId: "slot-id", status: "pending" },
      })
    );
  });

  it.each([
    {
      decision: "accepted",
      action: () => PoolSlotService.userAcceptSlot(ctx, "slot-id", { accountType: "bank", bankAccountId: "bank-id" } as never),
    },
    { decision: "rejected", action: () => PoolSlotService.userRejectSlot(ctx, "slot-id") },
  ])("notifies the pool owner when the member $decision the slot", async ({ decision, action }) => {
    await action();
    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "owner-user",
        type: `pool_slot_${decision}`,
        message: expect.stringContaining(`Jane Doe ${decision}`),
      })
    );
  });

  it("rejects accepting a slot with an account in another currency", async () => {
    vi.mocked(BankAccountService.getBankAccount).mockResolvedValue({
      data: { user: "member-user", accountDetail: { currencyCode: "EUR" } },
    } as never);

    await expect(
      PoolSlotService.userAcceptSlot(ctx, "slot-id", { accountType: "bank", bankAccountId: "bank-id" } as never)
    ).rejects.toThrow("Bank account currency must match the pool currency");

    expect(PoolSlotRepo.update).not.toHaveBeenCalled();
  });

  it("notifies the slot owner when the slot is revoked", async () => {
    await PoolSlotService.adminRevokeSlot(ctx, "slot-id");
    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "member-user",
        type: "pool_slot_revoked",
        data: { poolId: "pool-id", poolSlotId: "slot-id", status: "revoked" },
      })
    );
  });
});
