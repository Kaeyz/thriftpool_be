import { FieldSchemas } from "@packages/core/field-schema";
import { CurrencyCodeSchema, LimitInputSchema, PageInputSchema, SortDirectionSchema } from "@packages/core/zod-schemas";
import * as z from "zod";
import { IPPricingPlanSchema, PricingFeatureSchema } from "@/modules/pricing-plans/common/pricing-plan.zod";

export const SubscriptionStatusSchema = z.enum(["active", "expired", "cancelled"]);

export const SubscriptionSchema = z.object({
  id: z.string(),
  community: z.string(),
  pricingPlan: IPPricingPlanSchema,
  currency: CurrencyCodeSchema,
  monthlyPrice: z.number().positive(),
  durationMonths: z.number().int().positive(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  nextBillingDate: z.iso.date().optional(),
  status: SubscriptionStatusSchema,
  planFeatures: PricingFeatureSchema,
  autoRenew: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const ISSubscriptionSchema = SubscriptionSchema.omit({ createdAt: true, updatedAt: true });
export const IPSubscriptionSchema = ISSubscriptionSchema;

const SubscriptionPlanInputSchema = z.object({
  pricingPlanId: FieldSchemas.dbIdSchema("Pricing Plan ID"),
  currency: CurrencyCodeSchema,
  durationMonths: z.number().int().positive().optional(),
  autoRenew: z.boolean().optional(),
});

export const SubscriptionInputSchema = SubscriptionPlanInputSchema.extend({
  communityId: FieldSchemas.dbIdSchema("Community ID"),
});
export const WebAppSubscriptionInputSchema = SubscriptionPlanInputSchema;

export const SubscriptionParamsSchema = z.object({
  id: FieldSchemas.dbIdSchema("Subscription ID"),
});

export const SubscriptionQueryResponse = z.object({
  data: z.array(IPSubscriptionSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});

const SubscriptionSortKeySchema = z.enum(["createdAt"]);
export const SubscriptionQueryInputSchema = z.object({
  page: PageInputSchema,
  limit: LimitInputSchema,
  status: SubscriptionStatusSchema.optional(),
  communityId: FieldSchemas.dbIdSchema("Community ID").optional(),
  pricingPlanId: FieldSchemas.dbIdSchema("Pricing Plan ID").optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", SubscriptionSortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});

export const WebAppSubscriptionQuerySchema = SubscriptionQueryInputSchema.omit({ communityId: true });
