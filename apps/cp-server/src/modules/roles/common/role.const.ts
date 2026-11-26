import type { IRoleInput } from "../db/role.types";
import { RoleTypeSchema } from "./role.zod";
import { adminPortalDefaultPermission } from "@/lib/permissions/admin-portal";

export const adminDefaultRoleData: IRoleInput = {
  name: "System Admin",
  description: "Admin System admin role",
  type: RoleTypeSchema.enum.default,
  key: "system-admin-role",
  permissions: [adminPortalDefaultPermission.systemAdmin],
};
