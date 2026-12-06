import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetInvoicesQuery } from "../common/invoice.dto";
import { InvoiceService } from "../services/invoice.service";

export class InvoiceController {
  static async getMyInvoices(req: Request, res: Response) {
    const { page, limit, poolId, poolSlotId, type, status, turnNumber, sortKey, sortDir } = req.query as GetInvoicesQuery;
    const query: GetInvoicesQuery = { page, limit, poolId, poolSlotId, type, status, turnNumber, sortKey, sortDir };
    const serviceResponse = await InvoiceService.getMyInvoices(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getInvoices(req: Request, res: Response) {
    const { page, limit, poolId, poolSlotId, type, status, turnNumber, sortKey, sortDir } = req.query as GetInvoicesQuery;
    const query: GetInvoicesQuery = { page, limit, poolId, poolSlotId, type, status, turnNumber, sortKey, sortDir };
    const serviceResponse = await InvoiceService.getInvoices(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getInvoice(req: Request, res: Response) {
    const serviceResponse = await InvoiceService.getInvoice(req.ctx, req.params.id as string, { notFound: true });
    return getApiSuccessResponse(res, serviceResponse);
  }
}
