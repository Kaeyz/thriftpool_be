import { CurrencyCode } from "@packages/core/enums";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScoreRecordRepo } from "../../db/repo/score-record.repo";
import { TrustScoreRepo } from "../../db/repo/trust-score.repo";
import { TrustScoreService } from "../trust-score.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { CommunityMemberService } from "@/modules/community-members";

vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: { getActiveCommunityMemberById: vi.fn() },
}));
vi.mock("../../db/repo/trust-score.repo", () => ({
  TrustScoreRepo: {
    getByUser: vi.fn(),
    addAchievable: vi.fn(),
    addEarned: vi.fn(),
  },
}));
vi.mock("../../db/repo/score-record.repo", () => ({
  ScoreRecordRepo: {
    getBySlot: vi.fn(),
    create: vi.fn(),
    recordTurn: vi.fn(),
  },
}));

const ctx = { session: {} } as Ctx;
const userId = new Types.ObjectId().toString();
const memberId = new Types.ObjectId().toString();
const poolId = new Types.ObjectId().toString();
const slotId = new Types.ObjectId().toString();

describe("TrustScoreService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("retrieves a score for an active community member and rejects a missing member", async () => {
    vi.mocked(CommunityMemberService.getActiveCommunityMemberById)
      .mockResolvedValueOnce({ data: { user: { id: userId } }, message: "Retrieved" } as never)
      .mockResolvedValueOnce({ data: null, message: "Retrieved" });
    vi.mocked(TrustScoreRepo.getByUser).mockResolvedValue(null);

    expect((await TrustScoreService.getCommunityMemberScore(ctx, "community-1", memberId)).data.trustScore).toBeNull();
    expect(CommunityMemberService.getActiveCommunityMemberById).toHaveBeenCalledWith(ctx, "community-1", memberId);
    expect(TrustScoreRepo.getByUser).toHaveBeenCalledWith(ctx, userId);
    await expect(TrustScoreService.getCommunityMemberScore(ctx, "community-1", memberId)).rejects.toThrow(
      "Community member not found"
    );
    expect(TrustScoreRepo.getByUser).toHaveBeenCalledOnce();
  });

  it("records one commitment per slot using converted contribution weight", async () => {
    vi.mocked(TrustScoreRepo.addAchievable).mockResolvedValue({} as never);
    await TrustScoreService.recordPoolStart(ctx, {
      poolId,
      amount: 3_000_000,
      currencyCode: CurrencyCode.NGN,
      totalTurns: 8,
      slots: [{ id: slotId, userId, memberId, position: 1 }],
    });
    const record = vi.mocked(ScoreRecordRepo.create).mock.calls[0][1];
    expect(record.weightPerContribution.toString()).toBe("20");
    expect(record.totalAchievableScore.toString()).toBe("140");
    expect(record.exchangeRate).toBe("1500");
    expect(record.excludedTurn).toBe(1);
    expect(record.missedTurns).toEqual([]);
    expect(TrustScoreRepo.addAchievable).toHaveBeenCalledWith(ctx, userId, "140");
  });

  it("requires a transaction before recording a pool", async () => {
    await expect(
      TrustScoreService.recordPoolStart({} as Ctx, {
        poolId,
        amount: 2000,
        currencyCode: CurrencyCode.USD,
        totalTurns: 8,
        slots: [],
      })
    ).rejects.toThrow("require a database transaction");
    expect(ScoreRecordRepo.create).not.toHaveBeenCalled();
  });

  it("adds a separate commitment for each slot owned by the same user", async () => {
    vi.mocked(TrustScoreRepo.addAchievable).mockResolvedValue({} as never);
    await TrustScoreService.recordPoolStart(ctx, {
      poolId,
      amount: 2000,
      currencyCode: CurrencyCode.USD,
      totalTurns: 2,
      slots: [
        { id: slotId, userId, memberId, position: 1 },
        { id: new Types.ObjectId().toString(), userId, memberId, position: 2 },
      ],
    });
    expect(TrustScoreRepo.addAchievable).toHaveBeenCalledTimes(2);
    expect(TrustScoreRepo.addAchievable).toHaveBeenNthCalledWith(1, ctx, userId, "20");
    expect(TrustScoreRepo.addAchievable).toHaveBeenNthCalledWith(2, ctx, userId, "20");
  });

  it("awards an eligible turn only once", async () => {
    vi.mocked(ScoreRecordRepo.getBySlot)
      .mockResolvedValueOnce({
        member: new Types.ObjectId(memberId),
        excludedTurn: 1,
        totalTurns: 8,
        awardedTurns: [],
        missedTurns: [],
      } as never)
      .mockResolvedValueOnce({
        member: new Types.ObjectId(memberId),
        excludedTurn: 1,
        totalTurns: 8,
        awardedTurns: [2],
        missedTurns: [],
      } as never);
    vi.mocked(ScoreRecordRepo.recordTurn)
      .mockResolvedValueOnce({
        user: new Types.ObjectId(userId),
        weightPerContribution: Types.Decimal128.fromString("20"),
      } as never)
      .mockResolvedValueOnce(null);
    vi.mocked(TrustScoreRepo.addEarned).mockResolvedValue({} as never);
    const input = { poolSlotId: slotId, memberId, turn: 2, onTime: true };

    await TrustScoreService.recordContribution(ctx, input);
    await TrustScoreService.recordContribution(ctx, input);
    expect(TrustScoreRepo.addEarned).toHaveBeenCalledOnce();
    expect(TrustScoreRepo.addEarned).toHaveBeenCalledWith(ctx, userId, "20");
  });

  it("fails if an award would exceed the achievable score", async () => {
    vi.mocked(ScoreRecordRepo.getBySlot).mockResolvedValue({
      member: new Types.ObjectId(memberId),
      excludedTurn: 1,
      totalTurns: 8,
      awardedTurns: [],
      missedTurns: [],
    } as never);
    vi.mocked(ScoreRecordRepo.recordTurn).mockResolvedValue({
      user: new Types.ObjectId(userId),
      weightPerContribution: Types.Decimal128.fromString("20"),
    } as never);
    vi.mocked(TrustScoreRepo.addEarned).mockResolvedValue(null);
    await expect(
      TrustScoreService.recordContribution(ctx, { poolSlotId: slotId, memberId, turn: 2, onTime: true })
    ).rejects.toThrow("Trust score could not be updated");
  });

  it("records a late contribution once without awarding points", async () => {
    const existing = { member: new Types.ObjectId(memberId), excludedTurn: 1, totalTurns: 8, awardedTurns: [], missedTurns: [] };
    vi.mocked(ScoreRecordRepo.getBySlot)
      .mockResolvedValueOnce(existing as never)
      .mockResolvedValueOnce({ ...existing, missedTurns: [2] } as never);
    vi.mocked(ScoreRecordRepo.recordTurn).mockResolvedValue({} as never);
    const input = { poolSlotId: slotId, memberId, turn: 2, onTime: false };

    await TrustScoreService.recordContribution(ctx, input);
    await TrustScoreService.recordContribution(ctx, input);

    expect(ScoreRecordRepo.recordTurn).toHaveBeenCalledExactlyOnceWith(ctx, slotId, memberId, 2, false);
    expect(TrustScoreRepo.addEarned).not.toHaveBeenCalled();
  });

  it.each([
    [true, [], [2]],
    [false, [2], []],
  ])("rejects a conflicting recorded outcome", async (onTime, awardedTurns, missedTurns) => {
    vi.mocked(ScoreRecordRepo.getBySlot).mockResolvedValue({
      member: new Types.ObjectId(memberId),
      excludedTurn: 1,
      totalTurns: 8,
      awardedTurns,
      missedTurns,
    } as never);

    await expect(TrustScoreService.recordContribution(ctx, { poolSlotId: slotId, memberId, turn: 2, onTime })).rejects.toThrow(
      "conflicts with its recorded outcome"
    );
    expect(ScoreRecordRepo.recordTurn).not.toHaveBeenCalled();
  });

  it("returns null for no commitments and calculates the score otherwise", async () => {
    vi.mocked(TrustScoreRepo.getByUser)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        totalAchievableScore: Types.Decimal128.fromString("560"),
        totalEarnedScore: Types.Decimal128.fromString("400"),
      } as never);
    expect((await TrustScoreService.getUserScore(ctx, userId)).data.trustScore).toBeNull();
    expect((await TrustScoreService.getUserScore(ctx, userId)).data).toEqual({
      totalAchievableScore: "560",
      totalEarnedScore: "400",
      trustScore: 7.14,
    });
  });
});
