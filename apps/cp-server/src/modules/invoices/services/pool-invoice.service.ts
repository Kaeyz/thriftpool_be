import { AppError, StatusCodes } from "@packages/core/res-config";
import type { PoolInvoiceCreateInput, PoolInvoiceInput } from "../common/invoice.dto";
import * as resp from "../common/invoice.res";
import { InvoiceUtils } from "../common/invoice.utils";
import { InvoiceRepo } from "../db/repo/invoice.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { PoolSlotService } from "@/modules/pools";
import type { PoolSlotDoc } from "@/modules/pools/db/types/pool-slot.types";
import type { PoolDoc } from "@/modules/pools/db/types/pool.types";

export class PoolInvoiceService {
  private static getInvoiceParties(poolSlot: PoolSlotDoc, pool: PoolDoc) {
    const poolOwner = pool.poolMembers.find((poolMember) => poolMember.role === "owner");
    if (!poolOwner) throw new AppError(StatusCodes.NOT_FOUND, resp.POOL_OWNER_NOT_FOUND);
    if (!poolSlot.slotOwner?.member || !poolSlot.paymentInfo?.bankAccount) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.POOL_SLOT_ACCOUNT_NOT_FOUND);
    }
    if (!pool.poolAccountInfo?.bankAccount) throw new AppError(StatusCodes.BAD_REQUEST, resp.POOL_ACCOUNT_NOT_FOUND);
    return {
      sender: { accountType: poolSlot.paymentInfo.accountType, bankAccount: poolSlot.paymentInfo.bankAccount.id },
      receiver: { accountType: pool.poolAccountInfo.accountType, bankAccount: pool.poolAccountInfo.bankAccount.id },
      senderMember: poolSlot.slotOwner.member.id,
      receiverMember: poolOwner.member.id,
    };
  }

  static async createInvoiceForPoolSlot(ctx: Ctx, poolSlotId: string) {
    const { data: poolSlot } = await PoolSlotService.getPoolSlotRecord(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.POOL_SLOT_NOT_FOUND);
    if (poolSlot.cycleState?.state !== "active") throw new AppError(StatusCodes.BAD_REQUEST, resp.POOL_SLOT_NOT_ACTIVE);
    const { data: pool } = await PoolSlotService.getPoolRecord(ctx, poolSlot.pool.id);
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.POOL_NOT_FOUND);
    const { sender, receiver, senderMember, receiverMember } = PoolInvoiceService.getInvoiceParties(poolSlot, pool);
    const invoice = await InvoiceRepo.createForPoolSlotTurn(ctx, {
      type: "pool",
      invoiceData: { pool: pool.id, poolSlot: poolSlotId, turnNumber: poolSlot.position, senderMember, receiverMember },
      sender,
      receiver,
      amount: pool.amount,
      currencyCode: pool.currencyCode,
      status: "pending",
      issuedAt: new Date(),
      dueDate: new Date(poolSlot.cycleState.endDate),
    });
    if (!invoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_CREATED);
    return { data: InvoiceUtils.sanitize(invoice), message: resp.INVOICE_CREATED };
  }

  static async createPoolInvoice(ctx: Ctx, data: PoolInvoiceInput) {
    const { pool, poolSlot } = await PoolInvoiceService.getInvoiceEntities(ctx, data.invoiceData.pool, data.invoiceData.poolSlot);
    const { sender, receiver, senderMember, receiverMember } = PoolInvoiceService.getInvoiceParties(poolSlot, pool);
    const created = await InvoiceRepo.create(ctx, {
      ...data,
      sender,
      receiver,
      invoiceData: { ...data.invoiceData, senderMember, receiverMember },
    });
    const invoice = await InvoiceRepo.getById(ctx, created.id);
    if (!invoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_CREATED);
    return { data: InvoiceUtils.sanitize(invoice), message: resp.INVOICE_CREATED };
  }

  static async createPoolStartInvoices(ctx: Ctx, invoices: PoolInvoiceCreateInput[]) {
    const ids: string[] = [];
    for (const data of invoices) {
      const invoice = await InvoiceRepo.createForPoolSlotTurn(ctx, data);
      if (!invoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_CREATED);
      ids.push(invoice.id);
    }
    return { data: ids, message: resp.INVOICE_CREATED };
  }

  static async getInvoiceIdsByPools(ctx: Ctx, poolIds: string[], memberId?: string, poolSlotId?: string) {
    const result = await InvoiceRepo.getAll(
      ctx,
      { page: 1, limit: 100, type: "pool", poolIds, memberId, poolSlotId },
      { paginate: false }
    );
    return { data: result.data.map((invoice) => invoice.id), message: resp.INVOICE_RETRIEVED };
  }

  static async getInvoiceIdsByMembers(ctx: Ctx, memberIds: string[]) {
    const result = await InvoiceRepo.getAll(ctx, { page: 1, limit: 100, type: "pool", memberIds }, { paginate: false });
    return { data: result.data.map((invoice) => invoice.id), message: resp.INVOICE_RETRIEVED };
  }

  static async getPoolInvoicesByTurn(ctx: Ctx, poolId: string, turnNumber: number, limit: number) {
    const result = await InvoiceRepo.getAll(ctx, { type: "pool", poolId, turnNumber, page: 1, limit }, { paginate: false });
    return { data: result.data, message: resp.INVOICE_RETRIEVED };
  }

  static async updatePoolInvoice(ctx: Ctx, id: string, data: PoolInvoiceInput) {
    const { pool, poolSlot } = await PoolInvoiceService.getInvoiceEntities(ctx, data.invoiceData.pool, data.invoiceData.poolSlot);
    const { sender, receiver, senderMember, receiverMember } = PoolInvoiceService.getInvoiceParties(poolSlot, pool);
    const invoice = await InvoiceRepo.update(ctx, id, {
      ...data,
      sender,
      receiver,
      invoiceData: { ...data.invoiceData, senderMember, receiverMember },
    });
    if (!invoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_UPDATED);
    return { data: InvoiceUtils.sanitize(invoice), message: resp.INVOICE_UPDATED };
  }

  private static async getInvoiceEntities(ctx: Ctx, poolId: string, poolSlotId: string) {
    const { data: poolSlot } = await PoolSlotService.getPoolSlotRecord(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.POOL_SLOT_NOT_FOUND);
    if (poolSlot.pool.id !== poolId) throw new AppError(StatusCodes.BAD_REQUEST, resp.POOL_SLOT_POOL_MISMATCH);
    const { data: pool } = await PoolSlotService.getPoolRecord(ctx, poolId);
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.POOL_NOT_FOUND);
    return { pool, poolSlot };
  }
}
