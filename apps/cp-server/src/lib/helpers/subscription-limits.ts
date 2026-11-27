import { AppError, StatusCodes } from "@packages/core/res-config";
import { formatZodErrors } from "@packages/core/validation";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { PricingFeatureSchema } from "@/modules/pricing-plans/common/pricing-plan.zod";
import type { Feature } from "@/modules/pricing-plans/common/pricing-plan.zod";

export type PlanLimitKey = keyof Feature;

export const assertPlanLimit = (ctx: Ctx, feature: PlanLimitKey, currentCount: number) => {
  const community = ctx.community;
  if (!community) throw new AppError(StatusCodes.UNAUTHORIZED, "Community subscription is required");

  if (community.planType === "paid" && community.activeSubscription?.status !== "active") {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Active community subscription is required");
  }

  const planFeatures = community.planType === "free" ? {} : community.activeSubscription?.planFeatures;
  if (community.planType === "paid" && planFeatures === undefined) {
    throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Community subscription features are invalid");
  }

  const result = PricingFeatureSchema.safeParse(planFeatures);
  if (!result.success) {
    throw new AppError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Community subscription features are invalid",
      formatZodErrors(result.error)
    );
  }

  if (currentCount >= result.data[feature]) {
    throw new AppError(StatusCodes.BAD_REQUEST, `Plan limit reached for ${feature}`);
  }
};
