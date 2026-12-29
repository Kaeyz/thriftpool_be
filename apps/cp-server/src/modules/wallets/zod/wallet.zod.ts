import { FieldSchemas } from "@packages/core/field-schema";
import { CurrencyCodeSchema, LimitInputSchema, PageInputSchema, SortDirectionSchema } from "@packages/core/zod-schemas";
import * as z from "zod";
import { MAX_WALLET_AMOUNT } from "@/lib/helpers/wallet-amount";

export const WalletAmountSchema = z
  .string()
  .regex(/^(0|[1-9][0-9]*)$/)
  .refine((value) => value.length < 19 || (value.length === 19 && value <= MAX_WALLET_AMOUNT.toString()), {
    message: "Amount exceeds the supported range",
  })
  .describe("Nonnegative integer in the currency's minor units, encoded as a string");

export const WalletTypeSchema = z.enum(["user", "platform", "community"]);
export const WalletStatusSchema = z.enum(["active", "frozen", "closed"]);
export const WalletKycSchema = z.object({
  data: z.array(z.object({ id: z.string().optional(), key: z.string().optional(), value: z.string().optional() })),
  isVerified: z.boolean(),
});

export const WalletInputSchema = z.object({
  currency: CurrencyCodeSchema,
});

export const WalletSchema = z
  .object({
    id: z.string(),
    ref: z.string().min(1),
    type: WalletTypeSchema,
    user: z.string().min(1).optional(),
    community: z.string().min(1).optional(),
    currency: CurrencyCodeSchema,
    balance: WalletAmountSchema,
    status: WalletStatusSchema,
    kyc: WalletKycSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .superRefine((wallet, ctx) => {
    if ((wallet.type === "user") !== (wallet.user !== undefined)) {
      ctx.addIssue({ code: "custom", path: ["user"], message: "Only user wallets must have a user reference" });
    }
    if ((wallet.type === "community") !== (wallet.community !== undefined)) {
      ctx.addIssue({ code: "custom", path: ["community"], message: "Only community wallets must have a community reference" });
    }
  });

export const WalletQueryInputSchema = z.object({
  page: PageInputSchema,
  limit: LimitInputSchema,
  type: WalletTypeSchema.optional(),
  userId: FieldSchemas.dbIdSchema("User ID").optional(),
  communityId: FieldSchemas.dbIdSchema("Community ID").optional(),
  currency: CurrencyCodeSchema.optional(),
  status: WalletStatusSchema.optional(),
  ref: z.string().min(1).optional(),
  search: FieldSchemas.textSchema("search").optional(),
  sortKey: z.enum(["createdAt", "currency", "status"]).optional(),
  sortDir: SortDirectionSchema.optional(),
});

export const WalletListOptionsSchema = WalletQueryInputSchema.omit({
  type: true,
  userId: true,
  communityId: true,
});

export const WalletQueryResponseSchema = z.object({
  data: z.array(WalletSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});
