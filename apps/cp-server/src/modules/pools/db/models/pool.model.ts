import { currencyCodes } from "@packages/core/currencies";
import { addVirtualId, isPathSelected, parseSelectFromSchema, transform } from "@packages/core/database";
import { AccountTypeSchema } from "@packages/core/zod-schemas";
import type { Model, Query } from "mongoose";
import { Schema, models, model } from "mongoose";
import {
  DeadLineUnitSchema,
  MemberInPoolSchema,
  PoolCommunitySchema,
  PoolMemberRoleSchema,
  PoolPaymentIntervalSchema,
  PoolPaymentModeSchema,
  PoolStatusSchema,
} from "../../zod/pool.zod";
import type { IPool } from "../types/pool.types";
import { BANK_ACCOUNTS, COMMUNITIES, COMMUNITY_MEMBERS, POOLS } from "@/lib/definitions";
import { IPBankAccountSchema } from "@/modules/bank-accounts/zod/bank-account.zod";

const PoolSchema: Schema = new Schema(
  {
    community: { type: Schema.Types.ObjectId, ref: COMMUNITIES },
    name: String,
    description: String,
    amount: Number,
    noOfSlots: Number,
    currencyCode: { type: String, enum: currencyCodes, immutable: true },
    paymentInterval: { type: String, enum: PoolPaymentIntervalSchema.options },
    paymentMode: { type: String, enum: PoolPaymentModeSchema.options },
    poolAccountInfo: {
      accountType: { type: String, enum: AccountTypeSchema.options },
      bankAccount: { type: Schema.Types.ObjectId, ref: BANK_ACCOUNTS },
    },
    paymentDeadline: {
      value: Number,
      unit: { type: String, enum: DeadLineUnitSchema.options },
    },
    status: { type: String, enum: PoolStatusSchema.options },
    trustScoringEnabled: Boolean,
    poolMembers: [
      {
        member: { type: Schema.Types.ObjectId, ref: COMMUNITY_MEMBERS },
        role: { type: String, enum: PoolMemberRoleSchema.options },
      },
    ],
    startDate: Date,
    endDate: Date,
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

addVirtualId(PoolSchema);

PoolSchema.index({ name: "text", description: "text" });

PoolSchema.index({ name: 1 });
PoolSchema.index({ description: 1 });

const autoPopulate = function (this: Query<unknown, unknown>, next: () => void) {
  const projection = this.projection();

  if (isPathSelected(projection, "community")) {
    this.populate([{ transform, path: "community", select: parseSelectFromSchema(PoolCommunitySchema) }]);
  }
  if (isPathSelected(projection, "poolMembers")) {
    this.populate([{ transform, path: "poolMembers.member", select: parseSelectFromSchema(MemberInPoolSchema) }]);
  }
  if (isPathSelected(projection, "poolAccountInfo")) {
    this.populate([{ transform, path: "poolAccountInfo.bankAccount", select: parseSelectFromSchema(IPBankAccountSchema) }]);
  }
  next();
};

PoolSchema.pre("findOne", autoPopulate).pre("findOneAndUpdate", autoPopulate).pre("find", autoPopulate);

export const Pool: Model<IPool> = models[POOLS] || model<IPool>(POOLS, PoolSchema);
