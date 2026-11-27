import type * as z from "zod";
import type {
  IPSubscriptionSchema,
  ISSubscriptionSchema,
  SubscriptionInputSchema,
  SubscriptionQueryInputSchema,
  SubscriptionStatusSchema,
  WebAppSubscriptionQuerySchema,
  WebAppSubscriptionInputSchema,
} from "./subscription.zod";

export type ISSubscription = z.infer<typeof ISSubscriptionSchema>;
export type IPSubscription = z.infer<typeof IPSubscriptionSchema>;
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;
export type SubscriptionInput = z.infer<typeof SubscriptionInputSchema>;
export type WebAppSubscriptionInput = z.infer<typeof WebAppSubscriptionInputSchema>;
export type GetSubscriptionQuery = z.infer<typeof SubscriptionQueryInputSchema>;
export type GetWebAppSubscriptionQuery = z.infer<typeof WebAppSubscriptionQuerySchema>;
