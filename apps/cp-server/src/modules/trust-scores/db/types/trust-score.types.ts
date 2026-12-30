import type { Document, Types } from "mongoose";

export type ITrustScore = {
  user: Types.ObjectId;
  totalAchievableScore: Types.Decimal128;
  totalEarnedScore: Types.Decimal128;
};

export type TrustScoreDoc = ITrustScore & Document<Types.ObjectId>;
