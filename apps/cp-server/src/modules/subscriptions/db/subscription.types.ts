import type { Document } from "mongoose";
import type * as z from "zod";
import type { SubscriptionSchema } from "../common/subscription.zod";

export type ISubscription = Omit<z.infer<typeof SubscriptionSchema>, "id" | "pricingPlan"> & {
  pricingPlan: string;
};

export type SubscriptionDoc = z.infer<typeof SubscriptionSchema> & Document;

export type ISubscriptionInput = Omit<ISubscription, "createdAt" | "updatedAt" | "nextBillingDate"> & {
  nextBillingDate: string;
};
