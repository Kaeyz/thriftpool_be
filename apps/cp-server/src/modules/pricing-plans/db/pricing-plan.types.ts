import type { Document } from "mongoose";
import type * as z from "zod";
import type { PricingPlanInput } from "../common/pricing-plan.dto";
import type { PricingPlanSchema } from "../common/pricing-plan.zod";

export type IPricingPlan = Omit<z.infer<typeof PricingPlanSchema>, "id" | "createdAt" | "updatedAt"> & {
  version: number;
};

export type PricingPlanDoc = z.infer<typeof PricingPlanSchema> & Document;

export type IPricingPlanInput = PricingPlanInput & { key: string };

export interface IUpdatePricingPlan extends Partial<IPricingPlanInput> {
  isDefaultPlan?: IPricingPlan["isDefaultPlan"];
}
