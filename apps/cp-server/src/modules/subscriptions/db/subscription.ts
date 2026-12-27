import { addVirtualId, isPathSelected, parseSelectFromSchema, transform } from "@packages/core/database";
import { CurrencyCodeSchema } from "@packages/core/zod-schemas";
import { Schema, model, models, type Model, type Query } from "mongoose";
import { SubscriptionStatusSchema } from "../common/subscription.zod";
import type { ISubscription } from "./subscription.types";
import { COMMUNITIES, PRICING_PLANS, SUBSCRIPTIONS } from "@/lib/definitions";
import { IPPricingPlanSchema } from "@/modules/pricing-plans/common/pricing-plan.zod";

const SubscriptionSchema: Schema = new Schema(
  {
    community: { type: Schema.Types.ObjectId, ref: COMMUNITIES, required: true },
    pricingPlan: { type: Schema.Types.ObjectId, ref: PRICING_PLANS, required: true },
    currency: { type: String, enum: CurrencyCodeSchema.options, required: true },
    monthlyPrice: { type: Number, required: true },
    durationMonths: { type: Number, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    nextBillingDate: { type: String },
    status: { type: String, enum: SubscriptionStatusSchema.options, required: true },
    planFeatures: {
      type: Map,
      of: Schema.Types.Mixed,
      required: true,
    },
    autoRenew: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

addVirtualId(SubscriptionSchema);

const autoPopulate = function (this: Query<unknown, unknown>, next: () => void) {
  if (isPathSelected(this.projection(), "pricingPlan")) {
    this.populate({
      path: "pricingPlan",
      select: parseSelectFromSchema(IPPricingPlanSchema),
      transform,
    });
  }
  next();
};

SubscriptionSchema.pre("findOne", autoPopulate).pre("findOneAndUpdate", autoPopulate).pre("find", autoPopulate);

export const SubscriptionModel: Model<ISubscription> =
  models[SUBSCRIPTIONS] || model<ISubscription>(SUBSCRIPTIONS, SubscriptionSchema);
