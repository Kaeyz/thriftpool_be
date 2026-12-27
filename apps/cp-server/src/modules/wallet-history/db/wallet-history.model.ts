import { addVirtualId } from "@packages/core/database";
import { Schema, model, models, type Model } from "mongoose";
import { WalletHistoryTypeSchema } from "../zod/wallet-history.zod";
import type { IWalletHistory } from "./wallet-history.types";
import { WALLETS, WALLET_HISTORIES } from "@/lib/definitions";
import { castWalletAmount, validateWalletAmount } from "@/lib/helpers/wallet-amount";

const WalletHistorySchema = new Schema(
  {
    wallet: { type: Schema.Types.ObjectId, ref: WALLETS, required: true, immutable: true },
    type: { type: String, enum: WalletHistoryTypeSchema.options, required: true, immutable: true },
    amount: {
      type: Schema.Types.BigInt,
      required: true,
      immutable: true,
      set: castWalletAmount,
      validate: (value: bigint) => validateWalletAmount(value) && value > 0n,
    },
    balanceAfter: {
      type: Schema.Types.BigInt,
      required: true,
      immutable: true,
      set: castWalletAmount,
      validate: validateWalletAmount,
    },
    reason: { type: String, required: true, immutable: true, trim: true },
    reference: { type: String, required: true, immutable: true, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

addVirtualId(WalletHistorySchema, (_doc, ret) => {
  if (ret.wallet) ret.wallet = ret.wallet.toString();
  if (typeof ret.amount === "bigint") ret.amount = ret.amount.toString();
  if (typeof ret.balanceAfter === "bigint") ret.balanceAfter = ret.balanceAfter.toString();
});

WalletHistorySchema.index({ wallet: 1, reference: 1 }, { unique: true });
WalletHistorySchema.index({ wallet: 1, createdAt: -1 });

export const WalletHistory: Model<IWalletHistory> =
  models[WALLET_HISTORIES] || model<IWalletHistory>(WALLET_HISTORIES, WalletHistorySchema);
