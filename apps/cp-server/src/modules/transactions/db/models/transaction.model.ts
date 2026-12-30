import { addVirtualId, isPathSelected, parseSelectFromSchema } from "@packages/core/database";
import { CurrencyCode } from "@packages/core/enums";
import type { Model, Query } from "mongoose";
import { Schema, model, models } from "mongoose";
import { TransactionStatusSchema } from "../../zod/transaction.zod";
import type { ITransaction } from "../types/transaction.types";
import { ASSETS, BANK_ACCOUNTS, INVOICES, TRANSACTIONS } from "@/lib/definitions";
import { AssetReferenceSchema } from "@/modules/assets";

const TransactionSchema: Schema = new Schema(
  {
    ref: { type: String, required: true, immutable: true },
    invoice: { type: Schema.Types.ObjectId, ref: INVOICES, required: true },
    fromBankAccount: { type: Schema.Types.ObjectId, ref: BANK_ACCOUNTS },
    toBankAccount: { type: Schema.Types.ObjectId, ref: BANK_ACCOUNTS },
    amount: { type: Number, required: true, min: 0 },
    currencyCode: { type: String, enum: Object.values(CurrencyCode), required: true },
    status: { type: String, enum: TransactionStatusSchema.options, default: "pending" },
    proof: { type: Schema.Types.ObjectId, ref: ASSETS },
    reference: String,
    rejectionReason: String,
    submittedAt: Date,
    completedAt: Date,
  },
  { timestamps: true, versionKey: false }
);

addVirtualId(TransactionSchema);

const autoPopulate = function (this: Query<unknown, unknown>, next: () => void) {
  if (isPathSelected(this.projection(), "proof")) {
    this.populate({ path: "proof", select: parseSelectFromSchema(AssetReferenceSchema) });
  }
  next();
};

TransactionSchema.pre("findOne", autoPopulate).pre("find", autoPopulate).pre("findOneAndUpdate", autoPopulate);
TransactionSchema.index({ ref: 1 }, { unique: true, sparse: true });
TransactionSchema.index({ invoice: 1 });
TransactionSchema.index({ reference: 1 }, { sparse: true });

export const Transaction: Model<ITransaction> = models[TRANSACTIONS] || model<ITransaction>(TRANSACTIONS, TransactionSchema);
