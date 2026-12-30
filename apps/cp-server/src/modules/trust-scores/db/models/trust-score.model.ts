import { Schema, model, models, type Model } from "mongoose";
import type { ITrustScore } from "../types/trust-score.types";
import { TRUST_SCORES, USERS } from "@/lib/definitions";

const schema = new Schema<ITrustScore>(
  {
    user: { type: Schema.Types.ObjectId, ref: USERS, required: true },
    totalAchievableScore: { type: Schema.Types.Decimal128, required: true },
    totalEarnedScore: { type: Schema.Types.Decimal128, required: true },
  },
  { timestamps: true, versionKey: false }
);

schema.index({ user: 1 }, { unique: true });

export const TrustScoreModel: Model<ITrustScore> = models[TRUST_SCORES] || model<ITrustScore>(TRUST_SCORES, schema);
