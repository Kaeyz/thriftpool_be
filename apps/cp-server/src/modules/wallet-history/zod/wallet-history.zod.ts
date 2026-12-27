import { FieldSchemas } from "@packages/core/field-schema";
import { LimitInputSchema, PageInputSchema, SortDirectionSchema } from "@packages/core/zod-schemas";
import * as z from "zod";
import { WalletAmountSchema } from "@/modules/wallets/zod/wallet.zod";

export const WalletHistoryTypeSchema = z.enum(["credit", "debit"]);

export const WalletHistorySchema = z.object({
  id: z.string(),
  wallet: z.string(),
  type: WalletHistoryTypeSchema,
  amount: WalletAmountSchema.refine((value) => value !== "0", { message: "Amount must be positive" }),
  balanceAfter: WalletAmountSchema,
  reason: z.string().regex(/\S/),
  reference: z.string().regex(/\S/),
  createdAt: z.iso.datetime(),
});

export const WalletHistoryQueryInputSchema = z.object({
  walletId: FieldSchemas.dbIdSchema("Wallet ID"),
  page: PageInputSchema,
  limit: LimitInputSchema,
  type: WalletHistoryTypeSchema.optional(),
  reference: z.string().min(1).optional(),
  sortKey: z.enum(["createdAt", "amount"]).optional(),
  sortDir: SortDirectionSchema.optional(),
});
