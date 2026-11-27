import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { PricingPlanInputSchema, PricingPlanParamsSchema, PricingPlanQueryInputSchema } from "../common/pricing-plan.zod";
import { PricingPlanController } from "./pricing-plan.controller";
import { adminPortalPermissionCodes } from "@/lib/permissions/admin-portal";
import { useApiCtx } from "@/runtime/http/config/http-context";

const { general } = adminPortalPermissionCodes;

export const adminAppPricingPlanRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/pricing-plans`;

  router.get(
    `${baseRoute}/feature-options`,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.viewPricingPlans] },
    }),
    catchHttpError(PricingPlanController.getPricingFeaturesOptions)
  );

  router.get(
    `${baseRoute}/:id/set-default`,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.managePricingPlans] },
      dbTransaction: true,
    }),
    validateHttpInput(PricingPlanParamsSchema, "params"),
    catchHttpError(PricingPlanController.setDefaultPricingPlan)
  );

  router.put(
    `${baseRoute}/:id`,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.managePricingPlans] },
    }),
    validateHttpInput(PricingPlanParamsSchema, "params"),
    validateHttpInput(PricingPlanInputSchema, "body"),
    catchHttpError(PricingPlanController.updatedPricingPlan)
  );

  router.delete(
    `${baseRoute}/:id`,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.managePricingPlans] },
    }),
    validateHttpInput(PricingPlanParamsSchema, "params"),
    catchHttpError(PricingPlanController.deletePricingPlan)
  );

  router.get(
    baseRoute,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.viewPricingPlans] },
    }),
    validateHttpInput(PricingPlanQueryInputSchema, "query"),
    catchHttpError(PricingPlanController.getPricingPlans)
  );

  router.post(
    baseRoute,
    useApiCtx({
      authenticate: true,
      roleConfig: { admin: [general.managePricingPlans] },
    }),
    validateHttpInput(PricingPlanInputSchema, "body"),
    catchHttpError(PricingPlanController.createPricingPlan)
  );

  return router;
};

export const webAppPricingPlanRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/pricing-plans`;

  router.get(
    baseRoute,
    validateHttpInput(PricingPlanQueryInputSchema, "query"),
    catchHttpError(PricingPlanController.getGeneralPricingPlans)
  );

  return router;
};
