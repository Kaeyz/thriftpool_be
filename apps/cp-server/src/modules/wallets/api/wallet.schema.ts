import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import { WalletInputSchema, WalletQueryResponseSchema, WalletSchema } from "../zod/wallet.zod";

export const WebAppWalletSchemas = {
  CommunityWalletInput: z.toJSONSchema(WalletInputSchema),
  UserWalletInput: z.toJSONSchema(WalletInputSchema),
  CommunityWallet: z.toJSONSchema(HttpResponseSchema(WalletSchema)),
  UserWallet: z.toJSONSchema(HttpResponseSchema(WalletSchema)),
  Wallets: z.toJSONSchema(HttpResponseSchema(WalletQueryResponseSchema)),
};

export const AdminAppWalletSchemas = {
  Wallets: z.toJSONSchema(HttpResponseSchema(WalletQueryResponseSchema)),
};
