import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { WalletInputSchema, WalletListOptionsSchema, WalletQueryInputSchema } from "../zod/wallet.zod";
import { WalletController } from "./wallet.controller";
import { adminPortalPermissionCodes } from "@/lib/permissions/admin-portal";
import { useApiCtx } from "@/runtime/http/config/http-context";

export const webAppWalletRouter = (rootPath: string, router: Router) => {
  router.get(
    `${rootPath}/wallets/user`,
    useApiCtx({ authenticate: true }),
    validateHttpInput(WalletListOptionsSchema, "query"),
    catchHttpError(WalletController.getMyWallets)
  );
  router.post(
    `${rootPath}/wallets/user`,
    useApiCtx({ authenticate: true }),
    validateHttpInput(WalletInputSchema, "body"),
    catchHttpError(WalletController.createUserWallet)
  );
  router.get(
    `${rootPath}/wallets/community`,
    useApiCtx({ authenticate: true, requireCommunity: true, roleConfig: { community: ["owner"] } }),
    validateHttpInput(WalletListOptionsSchema, "query"),
    catchHttpError(WalletController.getCommunityWallets)
  );

  router.post(
    `${rootPath}/wallets/community`,
    useApiCtx({ authenticate: true, requireCommunity: true, roleConfig: { community: ["owner"] } }),
    validateHttpInput(WalletInputSchema, "body"),
    catchHttpError(WalletController.createCommunityWallet)
  );
  return router;
};

export const adminAppWalletRouter = (rootPath: string, router: Router) => {
  const walletAdmin = useApiCtx({ authenticate: true, roleConfig: { admin: [adminPortalPermissionCodes.general.viewWallets] } });

  router.get(
    `${rootPath}/wallets/platform`,
    walletAdmin,
    validateHttpInput(WalletListOptionsSchema, "query"),
    catchHttpError(WalletController.getPlatformWallets)
  );
  router.get(
    `${rootPath}/wallets`,
    walletAdmin,
    validateHttpInput(WalletQueryInputSchema, "query"),
    catchHttpError(WalletController.getWallets)
  );
  return router;
};
