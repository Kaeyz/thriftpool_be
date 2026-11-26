import { addVirtualId } from "@packages/core/database";
import type { Model } from "mongoose";
import { Schema, model, models } from "mongoose";
import { RoleTypeSchema } from "../common/role.zod";
import type { IRole } from "./role.types";
import { ROLES } from "@/lib/definitions";

const RoleSchema: Schema = new Schema(
  {
    name: String,
    description: String,
    permissions: [String],
    type: { type: String, enum: RoleTypeSchema.options },
    key: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

addVirtualId(RoleSchema);

RoleSchema.index({
  name: "text",
  description: "text",
  permissions: "text",
  key: "text",
});

export const Role: Model<IRole> = models[ROLES] || model<IRole>(ROLES, RoleSchema);
