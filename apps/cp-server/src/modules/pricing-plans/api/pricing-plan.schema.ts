import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import {
  FeatureConfigSchema,
  ISPricingPlanSchema,
  PricingPlanInputSchema,
  PricingPlanSchema,
  PricingPlansQueryResponse,
} from "../common/pricing-plan.zod";

export const AdminAppPricingPlanSchemas = {
  FeatureOptionsRS: z.toJSONSchema(HttpResponseSchema(z.array(FeatureConfigSchema))),
  GetPricingPlansRS: z.toJSONSchema(HttpResponseSchema(PricingPlansQueryResponse)),
  PricingPlanRS: z.toJSONSchema(HttpResponseSchema(ISPricingPlanSchema)),

  PricingPlan: z.toJSONSchema(PricingPlanSchema),
  PricingPlanInput: z.toJSONSchema(PricingPlanInputSchema),
};

export const WebAppPricingPlanSchemas = {
  GetPricingPlansRS: z.toJSONSchema(HttpResponseSchema(PricingPlansQueryResponse)),

  PricingPlan: z.toJSONSchema(PricingPlanSchema),
};
