import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import {
  SubscriptionInputSchema,
  SubscriptionParamsSchema,
  SubscriptionQueryInputSchema,
  WebAppSubscriptionQuerySchema,
  WebAppSubscriptionInputSchema,
} from "../common/subscription.zod";
import { SubscriptionController } from "./subscription.controller";
import { allCommunityAdmin } from "@/lib/definitions/roles";
import { adminPortalPermissionCodes } from "@/lib/permissions/admin-portal";
import { useApiCtx } from "@/runtime/http/config/http-context";

const { general } = adminPortalPermissionCodes;

export const adminAppSubscriptionRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/subscriptions`;

  router.get(
    `${baseRoute}/:id`,
    useApiCtx({ authenticate: true, roleConfig: { admin: [general.viewSubscriptions] } }),
    validateHttpInput(SubscriptionParamsSchema, "params"),
    catchHttpError(SubscriptionController.getSubscription)
  );

  router.get(
    baseRoute,
    useApiCtx({ authenticate: true, roleConfig: { admin: [general.viewSubscriptions] } }),
    validateHttpInput(SubscriptionQueryInputSchema, "query"),
    catchHttpError(SubscriptionController.getSubscriptions)
  );

  router.post(
    baseRoute,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.manageSubscriptions] },
      dbTransaction: true,
    }),
    validateHttpInput(SubscriptionInputSchema, "body"),
    catchHttpError(SubscriptionController.createSubscription)
  );

  return router;
};

export const webAppSubscriptionRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/subscriptions`;

  router.get(
    baseRoute,
    useApiCtx({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: allCommunityAdmin },
    }),
    validateHttpInput(WebAppSubscriptionQuerySchema, "query"),
    catchHttpError(SubscriptionController.getCurrentCommunitySubscriptions)
  );

  router.post(
    baseRoute,
    useApiCtx({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: ["owner"] },
      dbTransaction: true,
    }),
    validateHttpInput(WebAppSubscriptionInputSchema, "body"),
    catchHttpError(SubscriptionController.subscribeToPlan)
  );

  return router;
};
