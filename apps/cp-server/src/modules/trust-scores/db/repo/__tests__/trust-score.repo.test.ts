import { Types } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScoreRecordModel } from "../../models/score-record.model";
import { TrustScoreModel } from "../../models/trust-score.model";
import { ScoreRecordRepo } from "../score-record.repo";
import { TrustScoreRepo } from "../trust-score.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

describe("TrustScoreRepo", () => {
  afterEach(() => vi.restoreAllMocks());

  it("treats a score record created before missed-turn tracking as having no missed turns", () => {
    const record = ScoreRecordModel.hydrate({ awardedTurns: [1] });
    expect(record.missedTurns).toEqual([]);
  });

  it.each([
    [true, "awardedTurns"],
    [false, "missedTurns"],
  ])("atomically records a turn only if it has no prior outcome", async (onTime, field) => {
    const update = vi.spyOn(ScoreRecordModel, "findOneAndUpdate").mockResolvedValue(null as never);
    const ctx = { session: {} } as Ctx;
    await ScoreRecordRepo.recordTurn(ctx, "slot-1", "member-1", 2, onTime);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        poolSlot: "slot-1",
        member: "member-1",
        awardedTurns: { $ne: 2 },
        missedTurns: { $ne: 2 },
        excludedTurn: { $ne: 2 },
      }),
      { $addToSet: { [field]: 2 } },
      expect.objectContaining({ session: ctx.session })
    );
  });

  it("guards earned points against the achievable total in the update", async () => {
    const update = vi.spyOn(TrustScoreModel, "findOneAndUpdate").mockResolvedValue(null as never);
    const ctx = { session: {} } as Ctx;
    await TrustScoreRepo.addEarned(ctx, "user-1", "20");
    const [filter, change, options] = update.mock.calls[0];
    expect(filter).toEqual({
      user: "user-1",
      $expr: { $lte: [{ $add: ["$totalEarnedScore", Types.Decimal128.fromString("20")] }, "$totalAchievableScore"] },
    });
    expect(change).toEqual({ $inc: { totalEarnedScore: Types.Decimal128.fromString("20") } });
    expect(options).toEqual(expect.objectContaining({ session: ctx.session }));
  });
});
