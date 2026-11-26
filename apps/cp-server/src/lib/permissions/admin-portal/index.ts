import { AppError, StatusCodes } from "@packages/core/res-config";
import { createPermission, type PermissionRegister } from "../config";
import { generalAdminPermissionCodes, generalAdminPermissionsData } from "./general";
import type { Ctx } from "@/lib/ctx/ctx.types";

export const adminPortalDefaultPermission = { systemAdmin: "sys:adm:*" };

export const hasSystemAdminPermission = (roles: { permissions: string[] }[]) =>
  roles.some((role) => role.permissions.includes(adminPortalDefaultPermission.systemAdmin));

export const validateIsSuperAdmin = (
  ctx: Ctx,
  roles: { permissions: string[] }[],
  message = "Only a super admin can manage super admins"
) => {
  if (
    hasSystemAdminPermission(roles) &&
    ctx.requestSource !== "system" &&
    !hasSystemAdminPermission(ctx.loggedInUser?.roles ?? [])
  ) {
    throw new AppError(StatusCodes.UNAUTHORIZED, message);
  }
};

export const adminPortalPermissionCodes = {
  general: generalAdminPermissionCodes,
};

export const adminPortalPermissions: PermissionRegister = {
  general: generalAdminPermissionsData.map((permission) => createPermission(permission)),
};

export const getAdminPortalPermissionCategory = (permission: string) => {
  return Object.values(adminPortalPermissionCodes).find((category) => Object.values(category).includes(permission)) ?? null;
};
