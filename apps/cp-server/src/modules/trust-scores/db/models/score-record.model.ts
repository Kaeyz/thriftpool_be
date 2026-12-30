import { currencyCodes } from "@packages/core/currencies";
import { Schema, model, models, type Model } from "mongoose";
import type { IScoreRecord } from "../types/score-record.types";
import { COMMUNITY_MEMBERS, POOLS, POOL_SLOTS, SCORE_RECORDS, USERS } from "@/lib/definitions";

const schema = new Schema<IScoreRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: USERS, required: true },
    member: { type: Schema.Types.ObjectId, ref: COMMUNITY_MEMBERS, required: true },
    pool: { type: Schema.Types.ObjectId, ref: POOLS, required: true },
    poolSlot: { type: Schema.Types.ObjectId, ref: POOL_SLOTS, required: true },
    currencyCode: { type: String, enum: currencyCodes, required: true },
    baseCurrency: { type: String, enum: currencyCodes, required: true },
    exchangeRate: { type: String, required: true },
    weightPerContribution: { type: Schema.Types.Decimal128, required: true },
    totalAchievableScore: { type: Schema.Types.Decimal128, required: true },
    totalTurns: { type: Number, required: true, min: 1, validate: Number.isInteger },
    excludedTurn: { type: Number, required: true, min: 1, validate: Number.isInteger },
    awardedTurns: { type: [Number], default: [] },
    missedTurns: { type: [Number], default: [] },
  },
  { timestamps: true, versionKey: false }
);

schema.index({ poolSlot: 1 }, { unique: true });
schema.index({ user: 1 });

export const ScoreRecordModel: Model<IScoreRecord> = models[SCORE_RECORDS] || model<IScoreRecord>(SCORE_RECORDS, schema);
