import { AppError, StatusCodes } from "@packages/core/res-config";
import type { InvoiceDoc } from "../db/types/invoice.types";
import type { ISInvoice, ValidateInvoiceOptions } from "./invoice.dto";
import { INVOICE_NOT_FOUND } from "./invoice.res";

export class InvoiceUtils {
  static formatDueDate(date: Date): string {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      year: "numeric",
    }).format(date);
  }

  static sanitize(invoice: InvoiceDoc): ISInvoice {
    const obj = invoice.toJSON();
    delete obj.updatedAt;
    delete obj.issuedAt;
    return obj as unknown as ISInvoice;
  }

  static validateInvoice(invoice: InvoiceDoc | null, options: ValidateInvoiceOptions) {
    if (options.notFound && !invoice) throw new AppError(StatusCodes.NOT_FOUND, INVOICE_NOT_FOUND);
    if (options.status && invoice?.status !== options.status) {
      throw new AppError(StatusCodes.BAD_REQUEST, `Invoice must be ${options.status}`);
    }
    return invoice;
  }
}
