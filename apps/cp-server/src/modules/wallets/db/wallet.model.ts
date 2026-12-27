import { addVirtualId, createSubDocument } from "@packages/core/database";
import { CurrencyCodeSchema } from "@packages/core/zod-schemas";
import { Schema, model, models, type Model, type Types } from "mongoose";
import type { WalletKyc } from "../common/wallet.dto";
import { WalletStatusSchema, WalletTypeSchema } from "../zod/wallet.zod";
import type { IWallet } from "./wallet.types";
import { COMMUNITIES, USERS, WALLETS } from "@/lib/definitions";
import { castWalletAmount, validateWalletAmount } from "@/lib/helpers/wallet-amount";

const WalletKycDataSchema = createSubDocument<Omit<WalletKyc["data"][number], "id">>({
  key: { type: String },
  value: { type: String },
});

const WalletSchema = new Schema(
  {
    ref: { type: String, required: true, immutable: true },
    type: { type: String, enum: WalletTypeSchema.options, required: true, immutable: true },
    user: {
      type: Schema.Types.ObjectId,
      ref: USERS,
      immutable: true,
    },
    community: {
      type: Schema.Types.ObjectId,
      ref: COMMUNITIES,
      immutable: true,
    },
    currency: { type: String, enum: CurrencyCodeSchema.options, required: true, immutable: true },
    balance: { type: Schema.Types.BigInt, required: true, default: 0n, set: castWalletAmount, validate: validateWalletAmount },
    status: { type: String, enum: WalletStatusSchema.options, required: true, default: "active" },
    kyc: {
      data: [WalletKycDataSchema],
      isVerified: { type: Boolean, default: false },
    },
  },
  { timestamps: true, versionKey: false }
);

addVirtualId(WalletSchema, (_doc, ret) => {
  if (typeof ret.balance === "bigint") ret.balance = ret.balance.toString();
  if (ret.user) ret.user = String(ret.user);
  if (ret.community) ret.community = String(ret.community);
});

WalletSchema.index({ user: 1, currency: 1 }, { unique: true, partialFilterExpression: { type: "user" } });
WalletSchema.index({ community: 1, currency: 1 }, { unique: true, partialFilterExpression: { type: "community" } });
WalletSchema.index({ type: 1, currency: 1 }, { unique: true, partialFilterExpression: { type: "platform" } });
WalletSchema.index({ ref: 1 }, { unique: true });

export const Wallet: Model<IWallet> = models[WALLETS] || model<IWallet>(WALLETS, WalletSchema);
