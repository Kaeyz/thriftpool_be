import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { AdminInviteInputSchema, SetRoleSchema, UserParamsSchema, UsersQueryInputSchema } from "../zod/user.zod";
import { UserController } from "./user.controller";
import { webAppUserRouter } from "./user.routes";
import { generalAdminPermissionCodes } from "@/lib/permissions/admin-portal/general";
import { useApiCtx } from "@/runtime/http/config";

export const adminAppUserRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/users`;
  webAppUserRouter(rootPath, router);

  router.delete(`${baseRoute}/profile-photo`, useApiCtx({ authenticate: true }), catchHttpError(UserController.removeMyPicture));
  router.delete(
    `${baseRoute}/:id`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageUsers] } }),
    validateHttpInput(UserParamsSchema, "params"),
    catchHttpError(UserController.deleteUnverifiedUser)
  );
  router.put(
    `${baseRoute}/:id/set-roles`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageUsers] } }),
    validateHttpInput(UserParamsSchema, "params"),
    validateHttpInput(SetRoleSchema, "body"),
    catchHttpError(UserController.setUserRoles)
  );
  router.get(
    `${baseRoute}/:id/suspend`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageUsers] } }),
    validateHttpInput(UserParamsSchema, "params"),
    catchHttpError(UserController.suspendUser)
  );
  router.get(
    `${baseRoute}/:id/resend-invite`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageUsers] } }),
    validateHttpInput(UserParamsSchema, "params"),
    catchHttpError(UserController.resendAdminInvite)
  );
  router.get(
    `${baseRoute}/:id/activate`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageUsers] } }),
    validateHttpInput(UserParamsSchema, "params"),
    catchHttpError(UserController.activateUser)
  );
  router.get(
    `${baseRoute}/all-admins`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.viewUsers] } }),
    validateHttpInput(UsersQueryInputSchema, "query"),
    catchHttpError(UserController.getAdmins)
  );
  router.get(
    `${baseRoute}/all-users`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.viewUsers] } }),
    validateHttpInput(UsersQueryInputSchema, "query"),
    catchHttpError(UserController.getUsers)
  );
  router.post(
    baseRoute,
    useApiCtx({ authenticate: true, roleConfig: { admin: [generalAdminPermissionCodes.manageUsers] } }),
    validateHttpInput(AdminInviteInputSchema, "body"),
    catchHttpError(UserController.inviteAdmin)
  );

  return router;
};
