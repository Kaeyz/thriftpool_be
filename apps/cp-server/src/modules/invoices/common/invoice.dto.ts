import type { z } from "zod";
import type {
  ISInvoiceSchema,
  IPInvoiceSchema,
  PoolInvoiceInputSchema,
  PoolInvoiceCreateInputSchema,
  InvoiceStatusSchema,
  InvoicesQueryInputSchema,
} from "../zod/invoice.zod";

export type ISInvoice = z.infer<typeof ISInvoiceSchema>;
export type IPInvoice = z.infer<typeof IPInvoiceSchema>;
export type PoolInvoiceInput = z.infer<typeof PoolInvoiceInputSchema>;
export type PoolInvoiceCreateInput = z.infer<typeof PoolInvoiceCreateInputSchema>;
export type InvoiceNotificationData = Pick<PoolInvoiceInput, "amount" | "currencyCode" | "dueDate"> & {
  invoiceData: Pick<PoolInvoiceInput["invoiceData"], "pool" | "poolSlot" | "turnNumber">;
};
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;
export type GetInvoicesQuery = z.infer<typeof InvoicesQueryInputSchema>;
export type ValidateInvoiceOptions = { notFound?: true; status?: InvoiceStatus };
