import { FieldSchemas } from "@packages/core/field-schema";
import { PageInputSchema, LimitInputSchema, SortDirectionSchema, CurrencyCodeSchema } from "@packages/core/zod-schemas";
import * as z from "zod";
import { AssetReferenceSchema } from "@/modules/assets/zod/asset.zod";
import { ISSubscriptionSchema } from "@/modules/subscriptions/common/subscription.zod";

export const CommunityVisibilitySchema = z.enum(["private", "public"]);
export const CommunityPlanTypeSchema = z.enum(["free", "paid"]);
export const CommunitySettingsSchema = z.object({
  supportedCurrencies: z
    .array(CurrencyCodeSchema)
    .min(1)
    .refine((currencies) => new Set(currencies).size === currencies.length, "Currencies must be unique")
    .describe("Currencies permitted for new pools; defaults to NGN when creating a community."),
});

export const CommunitySchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  description: z.string(),
  logo: AssetReferenceSchema.nullish(),
  isSuspended: z.boolean(),
  visibility: CommunityVisibilitySchema,
  planType: CommunityPlanTypeSchema.default("free"),
  settings: CommunitySettingsSchema,
  activeSubscription: ISSubscriptionSchema.nullable().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const IPCommunitySchema = CommunitySchema.pick({
  id: true,
  name: true,
  key: true,
  logo: true,
  description: true,
  visibility: true,
  planType: true,
  settings: true,
  activeSubscription: true,
});
export const ISCommunitySchema = CommunitySchema.omit({ updatedAt: true });

export const CommunityInputSchema = z.object({
  name: FieldSchemas.nameSchema("name"),
  key: FieldSchemas.nameSchema("key"),
  description: FieldSchemas.textSchema("description"),
  visibility: FieldSchemas.enumSelectSchema("visibility", CommunityVisibilitySchema),
  settings: CommunitySettingsSchema.optional(),
});

export const CommunityQueryResponse = z.object({
  data: z.array(IPCommunitySchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});

export const CommunitySortKeySchema = z.enum(["name", "key", "createdAt"]);
export const CommunityQueryInputSchema = z.object({
  search: FieldSchemas.textSchema("search").optional(),
  page: PageInputSchema,
  limit: LimitInputSchema,
  communityIds: FieldSchemas.dbIdsSchema("communityIds").optional(),
  visibility: FieldSchemas.enumSelectSchema("visibility", CommunityVisibilitySchema).optional(),
  isSuspended: z.enum(["true", "false"]).optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", CommunitySortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});
