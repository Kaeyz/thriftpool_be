import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { TrustScoreMemberParamsSchema } from "../zod/trust-score.zod";
import { TrustScoreController } from "./trust-score.controller";
import { allCommunityMembers } from "@/lib/definitions/roles";
import { useApiCtx } from "@/runtime/http/config/http-context";

export const webAppTrustScoreRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/trust-scores`;
  router.get(`${baseRoute}/me`, useApiCtx({ authenticate: true }), catchHttpError(TrustScoreController.getMyScore));
  router.get(
    `${baseRoute}/members/:memberId`,
    useApiCtx({ authenticate: true, requireCommunity: true, roleConfig: { community: allCommunityMembers } }),
    validateHttpInput(TrustScoreMemberParamsSchema, "params"),
    catchHttpError(TrustScoreController.getMemberScore)
  );
  return router;
};
