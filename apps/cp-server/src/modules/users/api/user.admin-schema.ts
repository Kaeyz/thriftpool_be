import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import {
  UsersQueryResponse,
  AdminInviteInputSchema,
  SetRoleSchema,
  ISUserSchema,
  UpdateMyProfileSchema,
  UpdateMyPasswordSchema,
  UpdateMyEmailSchema,
  UpdateMyNotificationPreferenceSchema,
} from "../zod/user.zod";

export const AdminAppUserSchemas = {
  Users: z.toJSONSchema(HttpResponseSchema(UsersQueryResponse)),
  User: z.toJSONSchema(HttpResponseSchema(ISUserSchema)),

  AdminInviteInput: z.toJSONSchema(AdminInviteInputSchema),
  SetRoleInput: z.toJSONSchema(SetRoleSchema),
  UpdateMyProfileInput: z.toJSONSchema(UpdateMyProfileSchema),
  UpdateMyEmailInput: z.toJSONSchema(UpdateMyEmailSchema),
  UpdateMyPasswordInput: z.toJSONSchema(UpdateMyPasswordSchema),
  UpdateMyNotificationPreferenceInput: z.toJSONSchema(UpdateMyNotificationPreferenceSchema),
};
