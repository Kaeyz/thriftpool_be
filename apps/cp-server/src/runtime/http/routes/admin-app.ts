import { setupRouteAuth, setupDocs } from "@packages/core/route-config";
import type { Router } from "express";
import docsConfig from "@/api-docs/config/config";
import { getKeys } from "@/config/keys";
import { adminAppAuthRouter } from "@/modules/auth/api/auth.admin-routes";
import { AP_RoleRouter } from "@/modules/roles/api/role.routes";
import { adminAppUserRouter } from "@/modules/users/api/user.admin-routes";
import { webAppUtilsRouter } from "@/modules/utils/api/utils.routes";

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
  router = AP_RoleRouter(rootPath, router);
  router = webAppUtilsRouter(rootPath, router);

  router = setupDocs(router, options);

  return router;
};
