import type { Document, Types } from "mongoose";
import type { WalletHistoryType } from "../common/wallet-history.dto";

export type IWalletHistory = {
  wallet: string | Types.ObjectId;
  type: WalletHistoryType;
  amount: bigint;
  balanceAfter: bigint;
  reason: string;
  reference: string;
  createdAt: Date;
};

export type IWalletHistoryInput = Partial<IWalletHistory>;
export type WalletHistoryDoc = IWalletHistory & Document<Types.ObjectId>;
