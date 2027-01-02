import { describe, expect, it } from "vitest";
import { PricingPlanUtils } from "../pricing-plan.utils";

describe("PricingPlanUtils.sanitize", () => {
  it("returns the serialized pricing plan", () => {
    const plan = {
      id: "p1",
      name: "Basic",
      key: "basic",
      description: "Basic plan",
      features: {
        noOfMembers: 15,
        noOfActivePools: 1,
        noOfPoolSlots: 7,
      },
      defaultDurationInMonths: 1,
      type: "general",
      isDefaultPlan: true,
      priceOptions: { NGN: 1, USD: 1, EUR: 1, GBP: 1 },
    };
    expect(PricingPlanUtils.sanitize({ toJSON: () => plan } as never)).toEqual({
      ...plan,
      features: { ...plan.features, noOfWallets: 1 },
    });
  });
});
