import { addVirtualId, isPathSelected, parseSelectFromSchema, transform } from "@packages/core/database";
import { emailField, phoneNumberField, tokenField } from "@packages/core/db-fields";
import type { Model, Query } from "mongoose";
import { Schema, models, model } from "mongoose";
import { UserTypeSchema } from "../zod/user.zod";
import type { IUser } from "./user.types";
import { ASSETS, ROLES } from "@/lib/definitions";
import { AssetReferenceSchema } from "@/modules/assets";
import { IPRoleSchema } from "@/modules/roles/common/role.zod";

const UserSchema: Schema = new Schema(
  {
    firstName: String,
    lastName: String,
    otherNames: String,
    email: emailField,
    roles: [{ type: Schema.Types.ObjectId, ref: ROLES }],
    phoneNumber: phoneNumberField,
    profilePhoto: { type: Schema.Types.ObjectId, ref: ASSETS },
    isSuspended: { type: Boolean, default: false },
    userType: { type: String, enum: UserTypeSchema.options },
    password: String,
    token: tokenField,
    notificationPreference: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: false },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

addVirtualId(UserSchema);

UserSchema.index({
  firstName: "text",
  lastName: "text",
  otherNames: "text",
  "email.address": "text",
  "phone.number": "text",
});

UserSchema.index({ firstName: 1 });
UserSchema.index({ lastName: 1 });
UserSchema.index({ otherNames: 1 });
UserSchema.index({ customId: 1 });
UserSchema.index({ "email.address": 1 });
UserSchema.index({ "phone.number": 1 });

const autoPopulate = function (this: Query<unknown, unknown>, next: () => void) {
  if (isPathSelected(this.projection(), "profilePhoto")) {
    this.populate({ path: "profilePhoto", select: parseSelectFromSchema(AssetReferenceSchema) });
  }
  if (isPathSelected(this.projection(), "roles")) {
    this.populate([{ transform, path: "roles", select: parseSelectFromSchema(IPRoleSchema) }]);
  }
  next();
};

UserSchema.pre("findOne", autoPopulate).pre("findOneAndUpdate", autoPopulate).pre("find", autoPopulate);

export const User: Model<IUser> = models["users"] || model<IUser>("users", UserSchema);
