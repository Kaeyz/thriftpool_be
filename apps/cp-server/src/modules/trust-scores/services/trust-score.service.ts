import type { CurrencyCode } from "@packages/core/enums";
import { AppError, StatusCodes } from "@packages/core/res-config";
import { Types } from "mongoose";
import { calculatePoolPoints, ScoreDecimal } from "../common/score.utils";
import { ScoreRecordRepo } from "../db/repo/score-record.repo";
import { TrustScoreRepo } from "../db/repo/trust-score.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { CommunityMemberService } from "@/modules/community-members";

type PoolScoreInput = {
  poolId: string;
  amount: number;
  currencyCode: CurrencyCode;
  totalTurns: number;
  slots: { id: string; memberId: string; userId: string; position: number }[];
};

export class TrustScoreService {
  static async getCommunityMemberScore(ctx: Ctx, communityId: string, memberId: string) {
    const { data: member } = await CommunityMemberService.getActiveCommunityMemberById(ctx, communityId, memberId);
    if (!member) throw new AppError(StatusCodes.NOT_FOUND, "Community member not found");
    return this.getUserScore(ctx, member.user.id);
  }

  static async recordPoolStart(ctx: Ctx, input: PoolScoreInput) {
    if (!ctx.session) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Score updates require a database transaction");
    const points = calculatePoolPoints(input.amount, input.currencyCode, input.totalTurns);
    for (const slot of input.slots) {
      await ScoreRecordRepo.create(ctx, {
        user: new Types.ObjectId(slot.userId),
        member: new Types.ObjectId(slot.memberId),
        pool: new Types.ObjectId(input.poolId),
        poolSlot: new Types.ObjectId(slot.id),
        currencyCode: input.currencyCode,
        baseCurrency: points.baseCurrency,
        exchangeRate: points.rate,
        weightPerContribution: Types.Decimal128.fromString(points.weight),
        totalAchievableScore: Types.Decimal128.fromString(points.achievable),
        totalTurns: input.totalTurns,
        excludedTurn: slot.position,
        awardedTurns: [],
        missedTurns: [],
      });
      const score = await TrustScoreRepo.addAchievable(ctx, slot.userId, points.achievable);
      if (!score) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Trust score could not be updated");
    }
    return { data: null, message: "Pool trust scores recorded" };
  }

  static async getScoreRecord(ctx: Ctx, poolSlotId: string) {
    const record = await ScoreRecordRepo.getBySlot(ctx, poolSlotId);
    return {
      data: record ? { memberId: record.member.toString(), excludedTurn: record.excludedTurn } : null,
      message: "Score record retrieved",
    };
  }

  static async recordContribution(ctx: Ctx, input: { poolSlotId: string; memberId: string; turn: number; onTime: boolean }) {
    if (!ctx.session) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Score updates require a database transaction");
    if (!Number.isInteger(input.turn) || input.turn < 1) {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Contribution turn is invalid");
    }
    const existing = await ScoreRecordRepo.getBySlot(ctx, input.poolSlotId);
    if (
      !existing ||
      existing.member.toString() !== input.memberId ||
      input.turn > existing.totalTurns ||
      input.turn === existing.excludedTurn
    ) {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Contribution does not match the score record");
    }
    const recorded = input.onTime ? existing.awardedTurns : existing.missedTurns;
    const conflicting = input.onTime ? existing.missedTurns : existing.awardedTurns;
    if (conflicting.includes(input.turn)) {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Contribution score conflicts with its recorded outcome");
    }
    if (recorded.includes(input.turn)) return { data: null, message: "Contribution was already scored" };
    const record = await ScoreRecordRepo.recordTurn(ctx, input.poolSlotId, input.memberId, input.turn, input.onTime);
    if (!record) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Contribution score could not be recorded");
    if (input.onTime) {
      const score = await TrustScoreRepo.addEarned(ctx, record.user.toString(), record.weightPerContribution.toString());
      if (!score) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Trust score could not be updated");
    }
    return { data: null, message: "Contribution trust score recorded" };
  }

  static async getUserScore(ctx: Ctx, userId: string) {
    const score = await TrustScoreRepo.getByUser(ctx, userId);
    const achievable = new ScoreDecimal(score?.totalAchievableScore.toString() ?? "0");
    const earned = new ScoreDecimal(score?.totalEarnedScore.toString() ?? "0");
    if (achievable.isNegative() || earned.isNegative() || earned.gt(achievable)) {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Trust score totals are invalid");
    }
    return {
      data: {
        totalAchievableScore: achievable.toFixed(),
        totalEarnedScore: earned.toFixed(),
        trustScore: achievable.isZero() ? null : earned.div(achievable).mul(10).toDecimalPlaces(2).toNumber(),
      },
      message: "Trust score retrieved",
    };
  }
}
