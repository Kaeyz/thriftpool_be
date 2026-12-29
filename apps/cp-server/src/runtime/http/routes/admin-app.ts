import { setupRouteAuth, setupDocs } from "@packages/core/route-config";
import type { Router } from "express";
import docsConfig from "@/api-docs/config/config";
import { getKeys } from "@/config/keys";
import { adminAppAuthRouter } from "@/modules/auth/api/auth.admin-routes";
import { notificationRouter } from "@/modules/notifications/api/notification.routes";
import { adminAppPricingPlanRouter } from "@/modules/pricing-plans/api/pricing-plan.route";
import { adminAppRoleRouter } from "@/modules/roles/api/role.routes";
import { adminAppSubscriptionRouter } from "@/modules/subscriptions/api/subscription.routes";
import { adminAppUserRouter } from "@/modules/users/api/user.admin-routes";
import { adminAppUtilsRouter } from "@/modules/utils/api/utils.routes";
import { adminAppWalletRouter } from "@/modules/wallets/api/wallet.routes";

export const setupAdminAppRoutes = (router: Router) => {
  const rootPath = "/admin-app";
  const { serverPassword, serverUsername, appEnv } = getKeys();

  const options = {
    route: `${rootPath}/docs`,
    config: docsConfig.adminAppDocsConfig,
    auth: { username: serverUsername, password: serverPassword },
    appEnv,
  };

  router.use(`${rootPath}/*path`, setupRouteAuth(options.auth.username, options.auth.password));

  router = adminAppAuthRouter(rootPath, router);
  router = adminAppUserRouter(rootPath, router);
  router = notificationRouter(rootPath, router);
  router = adminAppRoleRouter(rootPath, router);
  router = adminAppPricingPlanRouter(rootPath, router);
  router = adminAppSubscriptionRouter(rootPath, router);
  router = adminAppUtilsRouter(rootPath, router);
  router = adminAppWalletRouter(rootPath, router);

  router = setupDocs(router, options);

  return router;
};
