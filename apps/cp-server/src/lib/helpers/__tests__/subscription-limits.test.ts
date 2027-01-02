import { CurrencyCodeSchema } from "@packages/core/zod-schemas";
import { describe, expect, it } from "vitest";
import { assertPlanLimit } from "../subscription-limits";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { ISCommunitySchema } from "@/modules/communities/zod/community.zod";

const freeCommunity = ISCommunitySchema.parse({
  id: "community-id",
  key: "community",
  name: "Community",
  description: "",
  logo: {
    id: "asset-id",
    provider: "cloudinary",
    filePath: "file-id",
    fileName: "logo.png",
    url: "https://example.com/logo.png",
  },
  isSuspended: false,
  visibility: "private",
  planType: "free",
  settings: { supportedCurrencies: ["NGN"] },
  createdAt: 0,
});
const freePlanCtx: Ctx = { requestSource: "web-app", community: freeCommunity };

describe("assertPlanLimit", () => {
  it.each([
    ["noOfMembers", 14, 15],
    ["noOfActivePools", 0, 1],
    ["noOfPoolSlots", 14, 15],
    ["noOfWallets", 0, 1],
  ] as const)("uses the free-plan default for %s", (feature, allowedCount, limit) => {
    expect(() => assertPlanLimit(freePlanCtx, feature, allowedCount)).not.toThrow();
    expect(() => assertPlanLimit(freePlanCtx, feature, limit)).toThrow(`Plan limit reached for ${feature}`);
  });

  it("requires an active subscription for paid communities", () => {
    const paidPlanCtx: Ctx = {
      ...freePlanCtx,
      community: { ...freeCommunity, planType: "paid" },
    };

    expect(() => assertPlanLimit(paidPlanCtx, "noOfMembers", 0)).toThrow("Active community subscription is required");
  });

  it("uses the active paid subscription's feature limits", () => {
    const paidCommunity = ISCommunitySchema.parse({
      ...freeCommunity,
      planType: "paid",
      activeSubscription: {
        id: "subscription-id",
        community: freeCommunity.id,
        pricingPlan: {
          id: "pricing-plan-id",
          name: "Custom",
          key: "custom",
          description: "",
          features: { noOfMembers: 2, noOfActivePools: 2, noOfPoolSlots: 2 },
          defaultDurationInMonths: 1,
          type: "custom",
          isDefaultPlan: false,
          priceOptions: Object.fromEntries(CurrencyCodeSchema.options.map((currency) => [currency, 1])),
        },
        currency: CurrencyCodeSchema.options[0],
        monthlyPrice: 1,
        durationMonths: 1,
        startDate: "2026-01-01",
        endDate: "2026-02-01",
        status: "active",
        planFeatures: { noOfMembers: 2, noOfActivePools: 2, noOfPoolSlots: 2 },
        autoRenew: false,
      },
    });
    const paidPlanCtx: Ctx = { requestSource: "web-app", community: paidCommunity };

    expect(() => assertPlanLimit(paidPlanCtx, "noOfMembers", 1)).not.toThrow();
    expect(() => assertPlanLimit(paidPlanCtx, "noOfMembers", 2)).toThrow("Plan limit reached for noOfMembers");
  });
});
