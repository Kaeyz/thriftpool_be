import { describe, expect, it } from "vitest";
import { pricingFeaturesOptions } from "../pricing-plan.const";
import { FeatureConfigSchema, PricingFeatureSchema } from "../pricing-plan.zod";

describe("pricing plan feature schemas", () => {
  it("accepts every feature option as a feature config", () => {
    for (const option of pricingFeaturesOptions) {
      expect(FeatureConfigSchema.safeParse(option).success).toBe(true);
    }
    expect(pricingFeaturesOptions.find(({ key }) => key === "noOfActivePools")).toMatchObject({
      name: "Active pools per community",
      description: "Maximum number of active pools allowed in each community",
    });
    expect(pricingFeaturesOptions.find(({ key }) => key === "noOfPoolSlots")?.default).toBe(15);
    expect(FeatureConfigSchema.parse({ key: "noOfPoolSlots", type: "number", name: "Slots", description: "" }).default).toBe(15);
  });

  it("applies defaults for new limits when parsing existing plan feature values", () => {
    expect(PricingFeatureSchema.parse({})).toEqual({
      noOfMembers: 15,
      noOfActivePools: 1,
      noOfPoolSlots: 15,
      noOfWallets: 1,
    });
  });

  it("rejects non-positive or fractional limits", () => {
    expect(PricingFeatureSchema.safeParse({ noOfMembers: 0 }).success).toBe(false);
    expect(PricingFeatureSchema.safeParse({ noOfPoolSlots: 1.5 }).success).toBe(false);
    expect(PricingFeatureSchema.safeParse({ noOfWallets: 0 }).success).toBe(false);
    expect(PricingFeatureSchema.parse({ noOfWallets: 3 }).noOfWallets).toBe(3);
  });
});
