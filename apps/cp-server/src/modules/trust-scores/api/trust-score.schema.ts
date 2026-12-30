import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import { TrustScoreSchema } from "../zod/trust-score.zod";

export const WebAppTrustScoreSchemas = {
  TrustScore: z.toJSONSchema(HttpResponseSchema(TrustScoreSchema)),
};
