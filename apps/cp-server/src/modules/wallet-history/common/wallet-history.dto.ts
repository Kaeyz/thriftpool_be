import type { z } from "zod";
import type { WalletHistoryQueryInputSchema, WalletHistorySchema, WalletHistoryTypeSchema } from "../zod/wallet-history.zod";

export type WalletHistoryType = z.infer<typeof WalletHistoryTypeSchema>;
export type IPWalletHistory = z.infer<typeof WalletHistorySchema>;
export type GetWalletHistoryQuery = z.infer<typeof WalletHistoryQueryInputSchema>;
