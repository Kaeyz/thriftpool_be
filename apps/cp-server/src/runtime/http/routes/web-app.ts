import { setupRouteAuth, setupDocs } from "@packages/core/route-config";
import type { Router } from "express";
import docsConfig from "@/api-docs/config/config";
import { getKeys } from "@/config/keys";
import { webAppAuthRouter } from "@/modules/auth/api/auth.web-routes";
import { webAppBankAccountHistoryRouter } from "@/modules/bank-account-history/api/bank-account-history.routes";
import { webAppBankAccountRouter } from "@/modules/bank-accounts/api/bank-account.routes";
import { webAppCommunityRouter } from "@/modules/communities/api/community.routes";
import { webAppCommunityInviteRouter } from "@/modules/community-invites/api/community-invite.routes";
import { webAppCommunityMemberRouter } from "@/modules/community-members/api/community-member.routes";
import { webAppInvoiceRouter } from "@/modules/invoices/api/invoice.routes";
import { notificationRouter } from "@/modules/notifications/api/notification.routes";
import { webAppPoolSlotRouter } from "@/modules/pools/api/pool-slot.routes";
import { webAppPoolRouter } from "@/modules/pools/api/pool.routes";
import { webAppPricingPlanRouter } from "@/modules/pricing-plans/api/pricing-plan.route";
import { webAppSubscriptionRouter } from "@/modules/subscriptions/api/subscription.routes";
import { webAppTransactionRouter } from "@/modules/transactions/api/transaction.routes";
import { webAppTrustScoreRouter } from "@/modules/trust-scores/api/trust-score.routes";
import { webAppUserRouter } from "@/modules/users/api/user.routes";
import { webAppUtilsRouter } from "@/modules/utils/api/utils.routes";
import { webAppWalletRouter } from "@/modules/wallets/api/wallet.routes";

export const setupWebAppRoutes = (router: Router) => {
  const rootPath = "/web-app";
  const { serverPassword, serverUsername, appEnv } = getKeys();

  const options = {
    route: `${rootPath}/docs`,
    config: docsConfig.webAppDocsConfig,
    auth: { username: serverUsername, password: serverPassword },
    appEnv,
  };

  router.use(`${rootPath}/*path`, setupRouteAuth(options.auth.username, options.auth.password));

  router = webAppAuthRouter(rootPath, router);
  router = webAppUserRouter(rootPath, router);
  router = notificationRouter(rootPath, router);
  router = webAppBankAccountRouter(rootPath, router);
  router = webAppBankAccountHistoryRouter(rootPath, router);
  router = webAppCommunityRouter(rootPath, router);
  router = webAppCommunityInviteRouter(rootPath, router);
  router = webAppCommunityMemberRouter(rootPath, router);
  router = webAppPoolRouter(rootPath, router);
  router = webAppPricingPlanRouter(rootPath, router);
  router = webAppSubscriptionRouter(rootPath, router);
  router = webAppPoolSlotRouter(rootPath, router);
  router = webAppInvoiceRouter(rootPath, router);
  router = webAppTransactionRouter(rootPath, router);
  router = webAppTrustScoreRouter(rootPath, router);
  router = webAppUtilsRouter(rootPath, router);
  router = webAppWalletRouter(rootPath, router);

  router = setupDocs(router, options);

  return router;
};
