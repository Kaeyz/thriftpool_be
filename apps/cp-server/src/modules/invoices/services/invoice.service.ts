import { AppError, StatusCodes } from "@packages/core/res-config";
import type { GetInvoicesQuery, ValidateInvoiceOptions } from "../common/invoice.dto";
import * as resp from "../common/invoice.res";
import { InvoiceUtils } from "../common/invoice.utils";
import { InvoiceRepo } from "../db/repo/invoice.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { PoolService } from "@/modules/pools";

export class InvoiceService {
  static async getInvoice(ctx: Ctx, id: string, options?: ValidateInvoiceOptions) {
    const { data: poolIds } = await PoolService.getCommunityPoolIds(ctx);
    let invoice = await InvoiceRepo.getByIdInPools(ctx, id, poolIds);
    if (options) invoice = InvoiceUtils.validateInvoice(invoice, options);
    return { data: invoice ? InvoiceUtils.sanitize(invoice) : null, message: resp.INVOICE_RETRIEVED };
  }

  static async getInvoices(ctx: Ctx, query: GetInvoicesQuery) {
    const { data: poolIds } = await PoolService.getCommunityPoolIds(ctx);
    const data = await InvoiceRepo.getAll(ctx, { ...query, poolIds });
    return { data, message: resp.INVOICE_RETRIEVED };
  }

  static async getMyInvoices(ctx: Ctx, query: GetInvoicesQuery) {
    const { data: poolIds } = await PoolService.getCommunityPoolIds(ctx);
    const memberId = ctx.communityMember?.id;
    if (!memberId) throw new AppError(StatusCodes.UNAUTHORIZED, "Community member required");
    const data = await InvoiceRepo.getAll(ctx, { ...query, poolIds, memberId });
    return { data, message: resp.INVOICE_RETRIEVED };
  }

  static async applyInvoiceRemittance(ctx: Ctx, invoiceId: string, transactionId: string, amount: number) {
    const invoice = await InvoiceRepo.applyRemittance(ctx, invoiceId, transactionId, amount);
    return {
      data: invoice ? InvoiceUtils.sanitize(invoice) : null,
      message: invoice ? resp.INVOICE_UPDATED : resp.INVOICE_NOT_UPDATED,
    };
  }

  static async deleteInvoice(ctx: Ctx, id: string) {
    const invoice = await InvoiceRepo.delete(ctx, id);
    if (!invoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_DELETED);
    return { data: null, message: resp.INVOICE_DELETED };
  }
}
