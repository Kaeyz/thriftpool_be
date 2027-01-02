import { beforeEach, describe, expect, it, vi } from "vitest";
import { PoolSlotRepo } from "../../db/repo/pool-slot.repo";
import { PoolRepo } from "../../db/repo/pool.repo";
import { PoolService } from "../pool.service";
import { PoolInvoiceService } from "@/modules/invoices";
import { TrustScoreService } from "@/modules/trust-scores";

vi.mock("../../db/repo/pool.repo", () => ({
  PoolRepo: { getAll: vi.fn(), getByIdInCommunity: vi.fn(), update: vi.fn() },
}));
vi.mock("../../db/repo/pool-slot.repo", () => ({
  PoolSlotRepo: { getAll: vi.fn(), update: vi.fn() },
}));
vi.mock("@/modules/bank-accounts", () => ({ BankAccountService: { getBankAccount: vi.fn() } }));
vi.mock("@/modules/invoices", () => ({ PoolInvoiceService: { createPoolStartInvoices: vi.fn() } }));
vi.mock("@/modules/community-members", () => ({ CommunityMemberService: {} }));
vi.mock("@/modules/trust-scores", () => ({ TrustScoreService: { recordPoolStart: vi.fn() } }));

describe("pool start scoring", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(PoolRepo.getAll).mockResolvedValue({ data: [], count: 0, page: 1, limit: 1 });
  });

  it("records commitments for approved slots when the pool starts", async () => {
    const pool = {
      id: "pool-1",
      status: "initiated",
      noOfSlots: 2,
      amount: 2000,
      currencyCode: "USD",
      paymentMode: "direct_payment",
      paymentInterval: "monthly",
      paymentDeadline: { value: 1, unit: "day" },
      poolMembers: [{ member: { id: "member-1" }, role: "owner" }],
    };
    const slots = [1, 2].map((position) => ({
      id: `slot-${position}`,
      position,
      slotOwner: { status: "approved", member: { id: `member-${position}`, user: { id: `user-${position}` } } },
      paymentInfo: { accountType: "bank_account", bankAccount: { id: `bank-${position}` } },
    }));
    const ctx = {
      community: { id: "community-1", planType: "free" },
      communityMember: { id: "member-1" },
      session: {},
    } as never;
    vi.mocked(PoolRepo.getByIdInCommunity).mockResolvedValue(pool as never);
    vi.mocked(PoolSlotRepo.getAll).mockResolvedValue({ data: slots, count: 2, page: 1, limit: 2 } as never);
    vi.mocked(PoolSlotRepo.update).mockResolvedValue({} as never);
    vi.mocked(PoolRepo.update).mockResolvedValue({ toJSON: () => ({ id: "pool-1" }) } as never);

    await PoolService.startPool(ctx, "pool-1");

    expect(TrustScoreService.recordPoolStart).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        poolId: "pool-1",
        amount: 2000,
        totalTurns: 2,
        slots: [
          { id: "slot-1", memberId: "member-1", userId: "user-1", position: 1 },
          { id: "slot-2", memberId: "member-2", userId: "user-2", position: 2 },
        ],
      })
    );
    expect(PoolRepo.update).toHaveBeenCalledWith(ctx, "pool-1", expect.objectContaining({ trustScoringEnabled: true }));
    expect(PoolRepo.getAll).toHaveBeenCalledWith(ctx, {
      communityId: "community-1",
      status: "ongoing",
      page: 1,
      limit: 1,
    });
  });

  it("prevents starting a pool when the community has reached its ongoing-pool limit", async () => {
    const pool = {
      id: "pool-1",
      status: "initiated",
      noOfSlots: 2,
      poolMembers: [{ member: { id: "member-1" }, role: "owner" }],
    };
    const ctx = {
      community: { id: "community-1", planType: "free" },
      communityMember: { id: "member-1" },
    } as never;
    vi.mocked(PoolRepo.getByIdInCommunity).mockResolvedValue(pool as never);
    vi.mocked(PoolRepo.getAll).mockResolvedValue({ data: [], count: 1, page: 1, limit: 1 });

    await expect(PoolService.startPool(ctx, "pool-1")).rejects.toThrow("Plan limit reached for noOfActivePools");

    expect(PoolSlotRepo.getAll).not.toHaveBeenCalled();
    expect(PoolInvoiceService.createPoolStartInvoices).not.toHaveBeenCalled();
    expect(TrustScoreService.recordPoolStart).not.toHaveBeenCalled();
    expect(PoolRepo.update).not.toHaveBeenCalled();
  });
});
