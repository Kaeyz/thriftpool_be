import { Types } from "mongoose";
import { TrustScoreModel } from "../models/trust-score.model";
import type { TrustScoreDoc } from "../types/trust-score.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class TrustScoreRepo {
  static getByUser(ctx: Ctx, userId: string): Promise<TrustScoreDoc | null> {
    return TrustScoreModel.findOne({ user: userId }, null, { session: ctx.session });
  }

  static addAchievable(ctx: Ctx, userId: string, value: string): Promise<TrustScoreDoc | null> {
    return TrustScoreModel.findOneAndUpdate(
      { user: userId },
      {
        $inc: { totalAchievableScore: Types.Decimal128.fromString(value) },
        $setOnInsert: { _id: new Types.ObjectId(userId), totalEarnedScore: Types.Decimal128.fromString("0") },
      },
      { new: true, upsert: true, session: ctx.session, runValidators: true }
    );
  }

  static addEarned(ctx: Ctx, userId: string, value: string): Promise<TrustScoreDoc | null> {
    const increment = Types.Decimal128.fromString(value);
    return TrustScoreModel.findOneAndUpdate(
      {
        user: userId,
        $expr: { $lte: [{ $add: ["$totalEarnedScore", increment] }, "$totalAchievableScore"] },
      },
      { $inc: { totalEarnedScore: increment } },
      { new: true, session: ctx.session, runValidators: true }
    );
  }
}
