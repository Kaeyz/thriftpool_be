import { addVirtualId, isPathSelected, parseSelectFromSchema, transform } from "@packages/core/database";
import { AccountTypeSchema } from "@packages/core/zod-schemas";
import type { Model } from "mongoose";
import { Schema, model, models, type Query } from "mongoose";
import { InvoiceStatusSchema, InvoiceTypeSchema, PoolSlotInInvoiceSchema, SlotMemberSchema } from "../../zod/invoice.zod";
import type { IInvoice } from "../types/invoice.types";
import { BANK_ACCOUNTS, COMMUNITY_MEMBERS, INVOICES, POOL_SLOTS, POOLS, TRANSACTIONS } from "@/lib/definitions";
import { IPBankAccountSchema } from "@/modules/bank-accounts/zod/bank-account.zod";

const InvoiceSchema: Schema = new Schema(
  {
    ref: { type: String, required: true, immutable: true },
    type: { type: String, enum: InvoiceTypeSchema.options, required: true },
    invoiceData: {
      pool: { type: Schema.Types.ObjectId, ref: POOLS, required: true },
      poolSlot: { type: Schema.Types.ObjectId, ref: POOL_SLOTS, required: true },
      turnNumber: { type: Number, required: true, min: 1, validate: Number.isInteger },
      senderMember: { type: Schema.Types.ObjectId, ref: COMMUNITY_MEMBERS, required: true },
      receiverMember: { type: Schema.Types.ObjectId, ref: COMMUNITY_MEMBERS, required: true },
    },
    sender: {
      accountType: { type: String, enum: AccountTypeSchema.options, required: true },
      bankAccount: { type: Schema.Types.ObjectId, ref: BANK_ACCOUNTS, required: true },
    },
    receiver: {
      accountType: { type: String, enum: AccountTypeSchema.options, required: true },
      bankAccount: { type: Schema.Types.ObjectId, ref: BANK_ACCOUNTS, required: true },
    },
    amount: { type: Number, required: true, min: 0 },
    currencyCode: { type: String, required: true },
    transactions: [{ type: Schema.Types.ObjectId, ref: TRANSACTIONS }],
    remittedAmount: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: InvoiceStatusSchema.options, default: "pending" },
    issuedAt: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    paidAt: Date,
  },
  { timestamps: true, versionKey: false }
);

addVirtualId(InvoiceSchema);
InvoiceSchema.index({ ref: 1 }, { unique: true, sparse: true });
InvoiceSchema.index(
  { "invoiceData.poolSlot": 1, "invoiceData.turnNumber": 1 },
  { unique: true, partialFilterExpression: { type: "pool" } }
);

const autoPopulate = function (this: Query<unknown, unknown>, next: () => void) {
  const projection = this.projection();
  if (isPathSelected(projection, "invoiceData")) {
    this.populate([
      { transform, path: "invoiceData.poolSlot", select: parseSelectFromSchema(PoolSlotInInvoiceSchema) },
      { transform, path: "invoiceData.senderMember", select: parseSelectFromSchema(SlotMemberSchema) },
      { transform, path: "invoiceData.receiverMember", select: parseSelectFromSchema(SlotMemberSchema) },
    ]);
  }
  for (const path of ["sender", "receiver"] as const) {
    if (isPathSelected(projection, path)) {
      this.populate({ transform, path: `${path}.bankAccount`, select: parseSelectFromSchema(IPBankAccountSchema) });
    }
  }
  next();
};

InvoiceSchema.pre("findOne", autoPopulate).pre("findOneAndUpdate", autoPopulate).pre("find", autoPopulate);

export const Invoice: Model<IInvoice> = models[INVOICES] || model<IInvoice>(INVOICES, InvoiceSchema);
