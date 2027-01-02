import { CurrencyCode } from "@packages/core/enums";
import { AppError, StatusCodes } from "@packages/core/res-config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as responses from "../../common/subscription.res";
import { SubscriptionRepository } from "../../db/subscription.repo";
import { SubscriptionService } from "../subscription.service";
import { expectAppError } from "@/lib/helpers/test";

const mocks = vi.hoisted(() => ({
  getCommunity: vi.fn(),
  getPricingPlanById: vi.fn(),
  setPlanType: vi.fn(),
}));

vi.mock("@/modules/communities", () => ({
  CommunityService: { getCommunity: mocks.getCommunity, setPlanType: mocks.setPlanType },
}));
vi.mock("@/modules/pricing-plans", () => ({
  PricingPlanApiService: { getPricingPlanById: mocks.getPricingPlanById },
}));
vi.mock("../../db/subscription.repo");

const ctx = { requestSource: "admin-app" } as const;
const pricingPlan = {
  id: "plan-1",
  name: "Basic",
  key: "basic",
  description: "Basic plan",
  features: { noOfMembers: 15, noOfActivePools: 1, noOfPoolSlots: 7, noOfWallets: 1 },
  defaultDurationInMonths: 1,
  type: "general",
  isDefaultPlan: false,
  priceOptions: { NGN: 1200, USD: 10, EUR: 9, GBP: 8 },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("SubscriptionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCommunity.mockResolvedValue({ data: { id: "community-1" } });
    mocks.getPricingPlanById.mockResolvedValue({ data: pricingPlan });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("rejects creating a subscription if the community already has an active one", async () => {
    vi.mocked(SubscriptionRepository.getCommunityActiveSubscription).mockResolvedValue({ id: "active-subscription" } as never);

    await expectAppError(
      () =>
        SubscriptionService.createSubscription(ctx, {
          communityId: "community-1",
          pricingPlanId: "plan-1",
          currency: CurrencyCode.NGN,
        }),
      new AppError(StatusCodes.BAD_REQUEST, responses.ACTIVE_SUBSCRIPTION_EXISTS)
    );
    expect(SubscriptionRepository.create).not.toHaveBeenCalled();
  });

  it("creates an active subscription using plan price and features", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-31T12:00:00.000Z"));
    vi.mocked(SubscriptionRepository.getCommunityActiveSubscription).mockResolvedValue(null);
    vi.mocked(SubscriptionRepository.create).mockResolvedValue({ toJSON: () => ({ id: "sub-1" }) } as never);
    const webCtx = { ...ctx, community: { id: "community-1" } } as never;

    await expect(
      SubscriptionService.createSubscriptionForCurrentCommunity(webCtx, {
        pricingPlanId: "plan-1",
        currency: CurrencyCode.NGN,
      })
    ).resolves.toMatchObject({ data: { id: "sub-1" }, message: responses.SUBSCRIPTION_CREATED });

    expect(SubscriptionRepository.create).toHaveBeenCalledWith(webCtx, {
      community: "community-1",
      pricingPlan: "plan-1",
      currency: CurrencyCode.NGN,
      monthlyPrice: 1200,
      durationMonths: 1,
      startDate: "2026-01-31",
      endDate: "2026-02-28",
      nextBillingDate: "2026-01-31",
      status: "active",
      planFeatures: pricingPlan.features,
      autoRenew: false,
    });
    expect(mocks.setPlanType).toHaveBeenCalledWith(expect.anything(), "community-1", "paid");
  });

  it("rejects subscriptions for missing communities", async () => {
    vi.mocked(SubscriptionRepository.getCommunityActiveSubscription).mockResolvedValue(null);
    mocks.getCommunity.mockResolvedValue({ data: null });

    await expectAppError(
      () =>
        SubscriptionService.createSubscription(ctx, {
          communityId: "missing-community",
          pricingPlanId: "plan-1",
          currency: CurrencyCode.NGN,
        }),
      new AppError(StatusCodes.NOT_FOUND, responses.COMMUNITY_NOT_FOUND)
    );
    expect(mocks.getPricingPlanById).not.toHaveBeenCalled();
  });
});
