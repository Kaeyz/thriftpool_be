import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { RoleInputSchema, RolesQueryInputSchema } from "../common/role.zod";
import { RoleController } from "./role.controller";
import { generalAdminPermissionCodes } from "@/lib/permissions/admin-portal/general";
import { useApiCtx } from "@/runtime/http/config/http-context";

export const adminAppRoleRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/roles`;

  router.get(
    `${baseRoute}/permissions`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.viewPermissions] } }),
    catchHttpError(RoleController.getAdminPermissions)
  );

  router.put(
    `${baseRoute}/:id`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageRoles] } }),
    validateHttpInput(RoleInputSchema, "body"),
    catchHttpError(RoleController.updateRole)
  );

  router.delete(
    `${baseRoute}/:id`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageRoles] } }),
    catchHttpError(RoleController.deleteRole)
  );

  router.get(
    baseRoute,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.viewRoles] } }),
    validateHttpInput(RolesQueryInputSchema, "query"),
    catchHttpError(RoleController.getRoles)
  );

  router.post(
    baseRoute,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageRoles] } }),
    validateHttpInput(RoleInputSchema, "body"),
    catchHttpError(RoleController.createRole)
  );

  return router;
};
