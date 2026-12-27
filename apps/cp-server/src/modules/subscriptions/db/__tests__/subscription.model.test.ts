import { isPathSelected, parseSelectFromSchema } from "@packages/core/database";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IPSubscriptionSchema } from "../../common/subscription.zod";
import { SubscriptionModel } from "../subscription";

describe("subscription population", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores community and plan details", () => {
    expect(SubscriptionModel.schema.path("community")).toBeDefined();
    expect(SubscriptionModel.schema.path("planFeatures")).toBeDefined();
  });

  it("retains the next billing date for persistence and list projections", () => {
    const subscription = new SubscriptionModel({ nextBillingDate: "2026-01-31" });

    expect(subscription.toObject().nextBillingDate).toBe("2026-01-31");
    expect(isPathSelected(parseSelectFromSchema(IPSubscriptionSchema), "nextBillingDate")).toBe(true);
  });

  it.each([
    [undefined, ["pricingPlan"]],
    [{ name: 1 }, []],
    [{ pricingPlan: 1 }, ["pricingPlan"]],
    [{ pricingPlan: 0 }, []],
  ])("populates selected paths for projection %s", async (projection, expectedPaths) => {
    vi.spyOn(SubscriptionModel.collection, "findOne").mockResolvedValue(null);

    const query = SubscriptionModel.findOne({}, projection);
    await query.exec();

    expect(query.getPopulatedPaths()).toEqual(expectedPaths);
  });

  it("populates the pricing plan when selecting the subscription list fields", async () => {
    vi.spyOn(SubscriptionModel.collection, "findOne").mockResolvedValue(null);

    const query = SubscriptionModel.findOne({}, parseSelectFromSchema(IPSubscriptionSchema));
    await query.exec();

    expect(query.getPopulatedPaths()).toEqual(["pricingPlan"]);
  });
});
