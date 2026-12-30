import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import { TrustScoreService } from "../services/trust-score.service";

export class TrustScoreController {
  static async getMyScore(req: Request, res: Response) {
    const result = await TrustScoreService.getUserScore(req.ctx, req.ctx.loggedInUser!.id);
    return getApiSuccessResponse(res, result);
  }

  static async getMemberScore(req: Request, res: Response) {
    const result = await TrustScoreService.getCommunityMemberScore(req.ctx, req.ctx.community!.id, req.params.memberId as string);
    return getApiSuccessResponse(res, result);
  }
}
