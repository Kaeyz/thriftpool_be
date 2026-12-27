import type { z } from "zod";
import type { WalletKycSchema, WalletQueryInputSchema, WalletSchema, WalletStatusSchema } from "../zod/wallet.zod";

export type WalletStatus = z.infer<typeof WalletStatusSchema>;
export type WalletKyc = z.infer<typeof WalletKycSchema>;
export type IPWallet = z.infer<typeof WalletSchema>;
export type GetWalletQuery = z.infer<typeof WalletQueryInputSchema>;
