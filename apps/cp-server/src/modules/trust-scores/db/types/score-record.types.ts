import type { CurrencyCode } from "@packages/core/enums";
import type { Document, Types } from "mongoose";

export type IScoreRecord = {
  user: Types.ObjectId;
  member: Types.ObjectId;
  pool: Types.ObjectId;
  poolSlot: Types.ObjectId;
  currencyCode: CurrencyCode;
  baseCurrency: CurrencyCode;
  exchangeRate: string;
  weightPerContribution: Types.Decimal128;
  totalAchievableScore: Types.Decimal128;
  totalTurns: number;
  excludedTurn: number;
  awardedTurns: number[];
  missedTurns: number[];
};

export type ScoreRecordDoc = IScoreRecord & Document<Types.ObjectId>;
