import type { PricingPlanDoc } from "../db/pricing-plan.types";
import type { IPPricingPlan, ISPricingPlan } from "./pricing-plan.dto";
import { ISPricingPlanSchema } from "./pricing-plan.zod";

export class PricingPlanUtils {
  static sanitize(pricingPlan: PricingPlanDoc | IPPricingPlan): ISPricingPlan {
    const obj = "toJSON" in pricingPlan ? pricingPlan.toJSON() : pricingPlan;
    return ISPricingPlanSchema.parse(obj);
  }
}
