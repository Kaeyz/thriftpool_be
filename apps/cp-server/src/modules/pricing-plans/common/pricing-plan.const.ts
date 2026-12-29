import type * as z from "zod";
import type { FeatureConfigSchema } from "./pricing-plan.zod";

type FeatureConfig = z.infer<typeof FeatureConfigSchema>;

export const pricingFeaturesOptions: FeatureConfig[] = [
  {
    name: "Members per community",
    key: "noOfMembers",
    default: 25,
    description: "Maximum number of active community members",
    type: "number",
  },
  {
    name: "Pools per community",
    key: "noOfPools",
    default: 3,
    description: "Maximum number of pools allowed in each community",
    type: "number",
  },
  {
    name: "Slots per pool",
    key: "noOfPoolSlots",
    default: 10,
    description: "Maximum number of member slots allowed in each pool",
    type: "number",
  },
  {
    name: "Wallets per community",
    key: "noOfWallets",
    default: 1,
    description: "Maximum number of community wallets",
    type: "number",
  },
];
