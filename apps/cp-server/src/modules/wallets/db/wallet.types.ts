import type { CurrencyCode } from "@packages/core/enums";
import type { Document, Types } from "mongoose";
import type { WalletKyc, WalletStatus } from "../common/wallet.dto";

export type IWallet = {
  ref: string;
  currency: CurrencyCode;
  balance: bigint;
  status: WalletStatus;
  kyc: WalletKyc;
  createdAt: Date;
  updatedAt: Date;
} & (
  | { type: "user"; user: string | Types.ObjectId; community?: never }
  | { type: "community"; community: string | Types.ObjectId; user?: never }
  | { type: "platform"; user?: never; community?: never }
);

export type IWalletInput = Partial<IWallet>;
export type WalletDoc = IWallet & Document<Types.ObjectId>;
