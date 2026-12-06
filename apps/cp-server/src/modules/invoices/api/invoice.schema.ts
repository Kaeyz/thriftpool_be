import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import { ISInvoiceSchema, InvoicesQueryResponse } from "../zod/invoice.zod";

export const WebAppInvoiceSchemas = {
  Invoices: z.toJSONSchema(HttpResponseSchema(InvoicesQueryResponse)),
  Invoice: z.toJSONSchema(HttpResponseSchema(ISInvoiceSchema)),
};
