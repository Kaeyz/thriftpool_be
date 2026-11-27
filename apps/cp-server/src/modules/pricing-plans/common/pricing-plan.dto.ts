import type * as z from "zod";
import type {
  IPPricingPlanSchema,
  ISPricingPlanSchema,
  PricingPlanInputSchema,
  PricingPlanQueryInputSchema,
  PricingPlanTypeSchema,
} from "./pricing-plan.zod";

export type PricingPlanType = z.infer<typeof PricingPlanTypeSchema>;

export type ISPricingPlan = z.infer<typeof ISPricingPlanSchema>;
export type IPPricingPlan = z.infer<typeof IPPricingPlanSchema>;
export type PricingPlanInput = z.infer<typeof PricingPlanInputSchema>;

export type GetPricingPlanQuery = z.infer<typeof PricingPlanQueryInputSchema>;
