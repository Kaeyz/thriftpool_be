import { FieldSchemas } from "@packages/core/field-schema";
import { CurrencyCodeSchema, LimitInputSchema, PageInputSchema, SortDirectionSchema } from "@packages/core/zod-schemas";
import * as z from "zod";

export const FeatureInputTypeSchema = z.enum(["text", "select", "number", "boolean"]);

const baseConfig = {
  name: z.string(),
  description: z.string(),
};

const FeatureLimitSchema = z.number().int().positive();

const NoOfMembersFeatureSchema = z.object({
  key: z.literal("noOfMembers"),
  type: z.literal("number"),
  default: FeatureLimitSchema.default(15),
  ...baseConfig,
});

const NoOfActivePoolsFeatureSchema = z.object({
  key: z.literal("noOfActivePools"),
  type: z.literal("number"),
  default: FeatureLimitSchema.default(1),
  ...baseConfig,
});

const NoOfPoolSlotsFeatureSchema = z.object({
  key: z.literal("noOfPoolSlots"),
  type: z.literal("number"),
  default: FeatureLimitSchema.default(15),
  ...baseConfig,
});

const NoOfWalletsFeatureSchema = z.object({
  key: z.literal("noOfWallets"),
  type: z.literal("number"),
  default: FeatureLimitSchema.default(1),
  ...baseConfig,
});

export const FeatureConfigSchema = z.discriminatedUnion("key", [
  NoOfMembersFeatureSchema,
  NoOfActivePoolsFeatureSchema,
  NoOfPoolSlotsFeatureSchema,
  NoOfWalletsFeatureSchema,
]);

export type FeatureConfig = z.infer<typeof FeatureConfigSchema>;

export const PricingFeatureSchema = z.object({
  noOfMembers: FeatureLimitSchema.default(15),
  noOfActivePools: FeatureLimitSchema.default(1),
  noOfPoolSlots: FeatureLimitSchema.default(15),
  noOfWallets: FeatureLimitSchema.default(1),
});

export type Feature = z.infer<typeof PricingFeatureSchema>;
export const PricingPlanTypeSchema = z.enum(["general", "custom"]);

const ValueSchema = z.number().positive();
const PriceOptionsSchema = z.object(
  CurrencyCodeSchema.options.reduce(
    (acc, currency) => {
      acc[currency] = ValueSchema;
      return acc;
    },
    {} as Record<z.infer<typeof CurrencyCodeSchema>, typeof ValueSchema>
  )
);

export const PricingPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string(),
  description: z.string(),
  features: PricingFeatureSchema,
  defaultDurationInMonths: z.number(),
  type: PricingPlanTypeSchema,
  isDefaultPlan: z.boolean(),
  priceOptions: PriceOptionsSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const ISPricingPlanSchema = PricingPlanSchema.omit({ createdAt: true, updatedAt: true });

export const IPPricingPlanSchema = ISPricingPlanSchema;

export const PricingPlanInputSchema = z.object({
  name: FieldSchemas.nameSchema("Name"),
  description: FieldSchemas.textSchema("Description"),
  type: PricingPlanTypeSchema,
  features: PricingFeatureSchema,
  defaultDurationInMonths: z.number(),
  priceOptions: PriceOptionsSchema,
});

export const PricingPlanParamsSchema = z.object({
  id: FieldSchemas.dbIdSchema("Pricing Plan ID"),
});

export const PricingPlansQueryResponse = z.object({
  data: z.array(IPPricingPlanSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});

const PricingPlanSortKeySchema = z.enum(["name", "createdAt", "description", "key"]);
export const PricingPlanQueryInputSchema = z.object({
  search: FieldSchemas.textSchema("search").optional(),
  page: PageInputSchema,
  limit: LimitInputSchema,
  type: FieldSchemas.enumSelectSchema("type", PricingPlanTypeSchema).optional(),
  isDefaultPlan: z.enum(["true", "false"]).optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", PricingPlanSortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});
