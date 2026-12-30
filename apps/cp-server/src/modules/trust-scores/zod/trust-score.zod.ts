import { FieldSchemas } from "@packages/core/field-schema";
import * as z from "zod";

export const TrustScoreSchema = z.object({
  totalAchievableScore: z.string(),
  totalEarnedScore: z.string(),
  trustScore: z.number().min(0).max(10).nullable(),
});

export const TrustScoreMemberParamsSchema = z.object({
  memberId: FieldSchemas.dbIdSchema("memberId"),
});
