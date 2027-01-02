import type { PricingPlanDoc } from "../db/pricing-plan.types";
import type { IPPricingPlan, ISPricingPlan } from "./pricing-plan.dto";

export const mockedDbPricingPlan = {
  id: "507f191e810c19729de860eb",
  key: "mock_pricing_plan",
  name: "Mock Pricing Plan",
  description: "Mock Pricing Plan Description",
  type: "general",
  defaultDurationInMonths: 3,
  features: {
    noOfMembers: 15,
    noOfActivePools: 1,
    noOfPoolSlots: 7,
    noOfWallets: 1,
  },
  priceOptions: {
    NGN: 10,
    USD: 5,
  },
  isDefaultPlan: true,
  createdAt: 0,
  updatedAt: 0,
} as unknown as PricingPlanDoc;

export const mockSanitizedPricingPlan: ISPricingPlan = {
  id: mockedDbPricingPlan.id,
  key: mockedDbPricingPlan.key,
  name: mockedDbPricingPlan.name,
  description: mockedDbPricingPlan.description,
  type: mockedDbPricingPlan.type,
  features: mockedDbPricingPlan.features,
  defaultDurationInMonths: mockedDbPricingPlan.defaultDurationInMonths,
  priceOptions: mockedDbPricingPlan.priceOptions,
  isDefaultPlan: mockedDbPricingPlan.isDefaultPlan,
};

export const populatedMockedRoleData: IPPricingPlan = mockSanitizedPricingPlan;
