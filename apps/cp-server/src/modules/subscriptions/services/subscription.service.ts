import { AppError, StatusCodes } from "@packages/core/res-config";
import type { GetSubscriptionQuery, SubscriptionInput, WebAppSubscriptionInput } from "../common/subscription.dto";
import * as responses from "../common/subscription.res";
import { SubscriptionUtils } from "../common/subscription.utils";
import { SubscriptionStatusSchema } from "../common/subscription.zod";
import { SubscriptionRepository } from "../db/subscription.repo";
import type { ISubscriptionInput } from "../db/subscription.types";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { CommunityService } from "@/modules/communities";
import { PricingPlanApiService } from "@/modules/pricing-plans";

export class SubscriptionService {
  static async #createSubscription(ctx: Ctx, communityId: string, input: Omit<SubscriptionInput, "communityId">) {
    const activeSubscription = await SubscriptionRepository.getCommunityActiveSubscription(ctx, communityId);
    if (activeSubscription) throw new AppError(StatusCodes.BAD_REQUEST, responses.ACTIVE_SUBSCRIPTION_EXISTS);

    const { data: community } = await CommunityService.getCommunity(ctx, communityId);
    if (!community) throw new AppError(StatusCodes.NOT_FOUND, responses.COMMUNITY_NOT_FOUND);

    const { data: pricingPlan } = await PricingPlanApiService.getPricingPlanById(ctx, input.pricingPlanId);
    const durationMonths = input.durationMonths ?? pricingPlan.defaultDurationInMonths;
    if (!Number.isInteger(durationMonths) || durationMonths <= 0) {
      throw new AppError(StatusCodes.BAD_REQUEST, responses.INVALID_SUBSCRIPTION_DURATION);
    }

    const monthlyPrice = pricingPlan.priceOptions[input.currency];
    if (monthlyPrice === undefined) {
      throw new AppError(StatusCodes.BAD_REQUEST, responses.CURRENCY_NOT_SUPPORTED);
    }

    const start = new Date();
    const startDate = SubscriptionUtils.formatDate(start);
    const subscriptionData: ISubscriptionInput = {
      community: communityId,
      pricingPlan: input.pricingPlanId,
      currency: input.currency,
      monthlyPrice,
      durationMonths,
      startDate,
      endDate: SubscriptionUtils.getEndDate(start, durationMonths),
      nextBillingDate: startDate,
      status: SubscriptionStatusSchema.enum.active,
      planFeatures: pricingPlan.features,
      autoRenew: input.autoRenew ?? false,
    };

    const subscription = await SubscriptionRepository.create(ctx, subscriptionData);
    await CommunityService.setPlanType(ctx, communityId, "paid");
    return { data: SubscriptionUtils.sanitize(subscription), message: responses.SUBSCRIPTION_CREATED };
  }

  static async createSubscription(ctx: Ctx, input: SubscriptionInput) {
    return this.#createSubscription(ctx, input.communityId, input);
  }

  static async createSubscriptionForCurrentCommunity(ctx: Ctx, input: WebAppSubscriptionInput) {
    const communityId = ctx.community?.id;
    if (!communityId) throw new AppError(StatusCodes.BAD_REQUEST, responses.COMMUNITY_CONTEXT_REQUIRED);
    return this.#createSubscription(ctx, communityId, input);
  }

  static async getSubscriptions(ctx: Ctx, query: GetSubscriptionQuery) {
    const data = await SubscriptionRepository.getAll(ctx, query);
    return { data, message: responses.SUBSCRIPTIONS_RETRIEVED };
  }

  static async getSubscription(ctx: Ctx, id: string) {
    const subscription = await SubscriptionRepository.getById(ctx, id);
    if (!subscription) throw new AppError(StatusCodes.NOT_FOUND, responses.SUBSCRIPTION_NOT_FOUND);
    return { data: SubscriptionUtils.sanitize(subscription), message: responses.SUBSCRIPTION_RETRIEVED };
  }
}
