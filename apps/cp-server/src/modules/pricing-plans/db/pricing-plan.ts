import { addVirtualId } from "@packages/core/database";
import { Schema, model, models, type Model } from "mongoose";
import { PricingPlanTypeSchema } from "../common/pricing-plan.zod";
import type { IPricingPlan } from "./pricing-plan.types";
import { PRICING_PLANS } from "@/lib/definitions";

const PricingPlanSchema: Schema = new Schema(
  {
    name: String,
    description: String,
    key: { type: String, unique: true, required: true },
    version: { type: Number, required: true, default: 1 },
    features: {
      type: Map,
      of: Schema.Types.Mixed,
    },
    priceOptions: {
      type: Map,
      of: Number,
    },
    defaultDurationInMonths: Number,
    isDefaultPlan: { type: Boolean, default: false },
    type: { type: String, enum: PricingPlanTypeSchema.options },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

addVirtualId(PricingPlanSchema);

PricingPlanSchema.index({
  name: "text",
  description: "text",
  key: "text",
});

export const PricingPlan: Model<IPricingPlan> = models[PRICING_PLANS] || model<IPricingPlan>(PRICING_PLANS, PricingPlanSchema);
