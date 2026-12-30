import { ScoreRecordModel } from "../models/score-record.model";
import type { IScoreRecord, ScoreRecordDoc } from "../types/score-record.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class ScoreRecordRepo {
  static getBySlot(ctx: Ctx, poolSlotId: string): Promise<ScoreRecordDoc | null> {
    return ScoreRecordModel.findOne({ poolSlot: poolSlotId }, null, { session: ctx.session });
  }

  static async create(ctx: Ctx, record: IScoreRecord): Promise<ScoreRecordDoc> {
    return new ScoreRecordModel({ ...record, _id: record.poolSlot }).save({ session: ctx.session });
  }

  static recordTurn(
    ctx: Ctx,
    poolSlotId: string,
    memberId: string,
    turn: number,
    onTime: boolean
  ): Promise<ScoreRecordDoc | null> {
    const outcome = onTime ? "awardedTurns" : "missedTurns";
    return ScoreRecordModel.findOneAndUpdate(
      {
        poolSlot: poolSlotId,
        member: memberId,
        excludedTurn: { $ne: turn },
        totalTurns: { $gte: turn },
        awardedTurns: { $ne: turn },
        missedTurns: { $ne: turn },
      },
      { $addToSet: { [outcome]: turn } },
      { new: true, session: ctx.session, runValidators: true }
    );
  }
}
