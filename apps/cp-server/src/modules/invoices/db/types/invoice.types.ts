import type { AccountType, CurrencyCode } from "@packages/core/enums";
import type { Document } from "mongoose";
import type { z } from "zod";
import type { InvoiceStatus } from "../../common/invoice.dto";
import type { InvoiceSchema } from "../../zod/invoice.zod";

export type IInvoice = {
  id: string;
  ref: string;
  type: "pool";
  sender: { accountType: AccountType; bankAccount: string };
  receiver: { accountType: AccountType; bankAccount: string };
  invoiceData: {
    pool: string;
    poolSlot: string;
    turnNumber: number;
    senderMember: string;
    receiverMember: string;
  };
  amount: number;
  currencyCode: CurrencyCode;
  transactions?: string[];
  remittedAmount?: number;
  status: InvoiceStatus;
  issuedAt: Date;
  dueDate: Date;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type IInvoiceInput = Partial<Omit<IInvoice, "ref">>;
export type InvoiceDoc = z.infer<typeof InvoiceSchema> & Document;
