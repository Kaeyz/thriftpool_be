import { addVirtualId, isPathSelected, parseSelectFromSchema } from "@packages/core/database";
import { CurrencyCode } from "@packages/core/enums";
import { CurrencyCodeSchema } from "@packages/core/zod-schemas";
import type { Model, Query } from "mongoose";
import { Schema, models, model } from "mongoose";
import { CommunityPlanTypeSchema } from "../zod/community.zod";
import type { ICommunity } from "./community.types";
import { ASSETS, COMMUNITIES, SUBSCRIPTIONS } from "@/lib/definitions";
import { AssetReferenceSchema } from "@/modules/assets";
import { IPSubscriptionSchema } from "@/modules/subscriptions/common/subscription.zod";

const CommunitySchema: Schema = new Schema(
  {
    name: String,
    description: String,
    key: String,
    logo: { type: Schema.Types.ObjectId, ref: ASSETS },
    isSuspended: { type: Boolean, default: false },
    visibility: { type: String, enum: ["private", "public"] },
    planType: { type: String, enum: CommunityPlanTypeSchema.options, default: "free" },
    settings: {
      supportedCurrencies: {
        type: [{ type: String, enum: CurrencyCodeSchema.options }],
        default: () => [CurrencyCode.NGN],
      },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

addVirtualId(CommunitySchema);

CommunitySchema.virtual("activeSubscription", {
  ref: SUBSCRIPTIONS,
  localField: "_id",
  foreignField: "community",
  justOne: true,
  match: (community: ICommunity) =>
    community.planType === "paid" ? { status: "active" } : { status: "active", _id: { $exists: false } },
});

const populateSubscription = function (this: Query<unknown, unknown>, next: () => void) {
  if (isPathSelected(this.projection(), "activeSubscription")) {
    this.populate({
      path: "activeSubscription",
      select: parseSelectFromSchema(IPSubscriptionSchema),
    });
  }
  next();
};

const populateLogo = function (this: Query<unknown, unknown>, next: () => void) {
  if (isPathSelected(this.projection(), "logo")) {
    this.populate({ path: "logo", select: parseSelectFromSchema(AssetReferenceSchema) });
  }
  next();
};

CommunitySchema.pre("findOne", populateSubscription).pre("find", populateSubscription);
CommunitySchema.pre("findOne", populateLogo).pre("find", populateLogo).pre("findOneAndUpdate", populateLogo);

CommunitySchema.index({ name: "text", key: "text", description: "text" });

CommunitySchema.index({ name: 1 });
CommunitySchema.index({ key: 1 });
CommunitySchema.index({ description: 1 });

export const Community: Model<ICommunity> = models[COMMUNITIES] || model<ICommunity>(COMMUNITIES, CommunitySchema);
