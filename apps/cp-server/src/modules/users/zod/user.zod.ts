import { FieldSchemas } from "@packages/core/field-schema";
import {
  EmailSchema,
  PhoneNumberSchema,
  TokenSchema,
  PageInputSchema,
  LimitInputSchema,
  SortDirectionSchema,
} from "@packages/core/zod-schemas";
import * as z from "zod";
import { AssetReferenceSchema } from "@/modules/assets/zod/asset.zod";
import { IPRoleSchema } from "@/modules/roles/common/role.zod";

export const UserTypeSchema = z.enum(["user", "admin"]);
export const NotificationPreferenceSchema = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  push: z.boolean().default(false),
});

export const UserSchema = z.object({
  id: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: EmailSchema,
  phoneNumber: PhoneNumberSchema,
  profilePhoto: AssetReferenceSchema.nullish(),
  isSuspended: z.boolean(),
  userType: UserTypeSchema,
  roles: z.array(IPRoleSchema),
  password: z.string(),
  token: TokenSchema,
  notificationPreference: NotificationPreferenceSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const AdminInviteInputSchema = z.object({
  emailAddress: FieldSchemas.emailSchema("Email Address"),
  roleIds: z.array(FieldSchemas.dbIdSchema("roleId")).min(1, { message: "At least one role is required" }),
});

export const SetRoleSchema = z.object({
  roleIds: z.array(FieldSchemas.dbIdSchema("roleId")).min(1, { message: "At least one role is required" }),
});

export const UserParamsSchema = z.object({
  id: FieldSchemas.dbIdSchema("userId"),
});

export const IPUserSchema = UserSchema.pick({
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  roles: true,
  userType: true,
  isSuspended: true,
});

export const ISUserSchema = UserSchema.omit({
  token: true,
  password: true,
  updatedAt: true,
});

export const UsersQueryResponse = z.object({
  data: z.array(IPUserSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});

export const UpdateMyProfileSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
});

export const UpdateMyNotificationPreferenceSchema = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  push: z.boolean().optional(),
});

export const UpdateMyEmailSchema = z.object({
  newEmailAddress: FieldSchemas.emailSchema("New Email Address"),
  password: FieldSchemas.passwordSchema("Password"),
});

export const UpdateMyPasswordSchema = z
  .object({
    currentPassword: FieldSchemas.passwordSchema("currentPassword"),
    newPassword: FieldSchemas.passwordSchema("newPassword"),
    confirmPassword: FieldSchemas.passwordSchema("confirmPassword"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from current password",
  });

export const UserSortKeySchema = z.enum(["firstName", "lastName", "emailAddress", "phoneNumber", "createdAt"]);
export const UsersQueryInputSchema = z.object({
  search: FieldSchemas.textSchema("search").optional(),
  page: PageInputSchema,
  limit: LimitInputSchema,
  userType: FieldSchemas.enumSelectSchema("userType", UserTypeSchema).optional(),
  isSuspended: z.enum(["true", "false"]).optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", UserSortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});
