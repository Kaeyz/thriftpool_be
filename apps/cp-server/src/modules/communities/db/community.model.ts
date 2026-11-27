import { addVirtualId, isPathSelected, parseSelectFromSchema } from "@packages/core/database";
import { mediaFileField } from "@packages/core/db-fields";
import type { Model, Query } from "mongoose";
import { Schema, models, model } from "mongoose";
import { CommunityPlanTypeSchema } from "../zod/community.zod";
import type { ICommunity } from "./community.types";
import { COMMUNITIES, SUBSCRIPTIONS } from "@/lib/definitions";
import { IPSubscriptionSchema } from "@/modules/subscriptions/common/subscription.zod";

const CommunitySchema: Schema = new Schema(
  {
    name: String,
    description: String,
    key: String,
    logo: mediaFileField,
    isSuspended: { type: Boolean, default: false },
    visibility: { type: String, enum: ["private", "public"] },
    planType: { type: String, enum: CommunityPlanTypeSchema.options, default: "free" },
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

const autoPopulate = function (this: Query<unknown, unknown>, next: () => void) {
  if (isPathSelected(this.projection(), "activeSubscription")) {
    this.populate({
      path: "activeSubscription",
      select: parseSelectFromSchema(IPSubscriptionSchema),
    });
  }
  next();
};

CommunitySchema.pre("findOne", autoPopulate).pre("find", autoPopulate);

CommunitySchema.index({ name: "text", key: "text", description: "text" });

CommunitySchema.index({ name: 1 });
CommunitySchema.index({ key: 1 });
CommunitySchema.index({ description: 1 });

export const Community: Model<ICommunity> = models[COMMUNITIES] || model<ICommunity>(COMMUNITIES, CommunitySchema);
