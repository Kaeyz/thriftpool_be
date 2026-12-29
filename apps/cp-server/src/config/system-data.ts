import type { NextFunction, Request, Response } from "express";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { AdminRoleService } from "@/modules/roles";
import { AdminAccountService } from "@/modules/users";
import { PlatformWalletService } from "@/modules/wallets";

export const setupSystemData = async () => {
  const ctx: Ctx = { requestSource: "system" };
  await AdminRoleService.getDefaultAdminRole(ctx);
  await AdminAccountService.createSuperAdmin(ctx);
  await PlatformWalletService.initializePlatformWallets(ctx);
  // eslint-disable-next-line no-console
  console.log("Thriftpool is ready for business");
};

export const resolveReqSrc = (req: Request, _res: Response, next: NextFunction) => {
  if (req.path.includes("docs") || req.path.includes("socket")) {
    return next();
  }

  if (req.path.startsWith("/web-app")) {
    req.ctx = { requestSource: "web-app" };
  } else if (req.path === "/admin-app" || req.path.startsWith("/admin-app/")) {
    req.ctx = { requestSource: "admin-app" };
  }

  next();
};
