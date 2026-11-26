import { AppError, StatusCodes } from "@packages/core/res-config";
import type { Request, Response } from "express";
import passport from "passport";
import type { PermissionCode } from "./ctx.types";
import { adminPortalDefaultPermission, getAdminPortalPermissionCategory } from "@/lib/permissions/admin-portal";
import type { ISUser } from "@/modules/users/common/user.dto";

export const authenticateUser = (req: Request, res: Response): Promise<ISUser> => {
  return new Promise((resolve, reject) => {
    passport.authenticate("jwt", { session: false }, (err: string, user: ISUser) => {
      if (err) return reject(new AppError(StatusCodes.UNAUTHENTICATED, "Authentication failed", err));
      if (!user) return reject(new AppError(StatusCodes.UNAUTHENTICATED, "Session expired or invalid"));
      if (user.isSuspended) return reject(new AppError(StatusCodes.UNAUTHENTICATED, "Account is suspended. Contact support"));
      return resolve(user);
    })(req, res);
  });
};

export const authorizeAdmin = async (user: ISUser, permissionCode?: PermissionCode) => {
  if (user?.userType !== "admin") throw new AppError(StatusCodes.UNAUTHORIZED, "User must be an admin");
  let isAuthorized = true;

  if (permissionCode) {
    const permissionCodes = Array.isArray(permissionCode) ? permissionCode : [permissionCode];
    isAuthorized = false;
    const userPermissions = user.roles.flatMap((role) => role.permissions);

    const userIdSuperAdmin = userPermissions.includes(adminPortalDefaultPermission.systemAdmin);
    if (userIdSuperAdmin) isAuthorized = true;

    for (const code of permissionCodes) {
      const category = getAdminPortalPermissionCategory(code);
      if ((category && userPermissions.includes(category.all)) || userPermissions.includes(code)) {
        isAuthorized = true;
        break;
      }
    }

    if (!isAuthorized) throw new AppError(StatusCodes.UNAUTHORIZED, "Admin not authorized");
  }

  return isAuthorized;
};
