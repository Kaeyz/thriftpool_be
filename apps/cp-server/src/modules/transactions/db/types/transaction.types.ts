import type { CurrencyCode } from "@packages/core/enums";
import type { Document } from "mongoose";
import type { z } from "zod";
import type { TransactionStatus } from "../../common/transaction.dto";
import type { TransactionSchema } from "../../zod/transaction.zod";

export type ITransaction = {
  id: string;
  ref: string;
  invoice: string;
  fromBankAccount?: string;
  toBankAccount?: string;
  amount: number;
  currencyCode: CurrencyCode;
  status: TransactionStatus;
  proof?: string;
  reference?: string;
  rejectionReason?: string;
  submittedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type ITransactionInput = Partial<Omit<ITransaction, "ref">>;
export type TransactionDoc = z.infer<typeof TransactionSchema> & Document;
