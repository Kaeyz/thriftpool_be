import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import { ISRoleSchema, RoleInputSchema, RoleSchema, RolesQueryResponse } from "../common/role.zod";
import { PermissionRegisterSchema } from "@/lib/permissions/config";

export const AdminAppRoleSchemas = {
  PermissionsRS: z.toJSONSchema(HttpResponseSchema(PermissionRegisterSchema)),
  GetRolesRS: z.toJSONSchema(HttpResponseSchema(RolesQueryResponse)),
  RoleRS: z.toJSONSchema(HttpResponseSchema(ISRoleSchema)),

  Role: z.toJSONSchema(RoleSchema),
  RoleInput: z.toJSONSchema(RoleInputSchema),
};
