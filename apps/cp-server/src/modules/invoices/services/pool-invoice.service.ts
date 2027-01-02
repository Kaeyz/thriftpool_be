import type { AccountType } from "@packages/core/enums";
import { AppError, StatusCodes } from "@packages/core/res-config";
import type { InvoiceNotificationData, IPInvoice, PoolInvoiceCreateInput, PoolInvoiceInput } from "../common/invoice.dto";
import * as resp from "../common/invoice.res";
import { InvoiceUtils } from "../common/invoice.utils";
import { InvoiceRepo } from "../db/repo/invoice.repo";
import type { IInvoiceInput } from "../db/types/invoice.types";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { CommunityMemberService } from "@/modules/community-members";
import { NotificationService } from "@/modules/notifications";
import { PoolSlotService } from "@/modules/pools";
import type { PoolSlotDoc } from "@/modules/pools/db/types/pool-slot.types";
import type { PoolDoc } from "@/modules/pools/db/types/pool.types";

export class PoolInvoiceService {
  private static isInvoiceForSlot(invoice: IPInvoice, poolSlotId: string, memberId: string, position: number) {
    const isSenderSlot = invoice.invoiceData.senderMember.id === memberId && invoice.invoiceData.poolSlot.id === poolSlotId;
    const isReceiverSlot = invoice.invoiceData.receiverMember.id === memberId && invoice.invoiceData.turnNumber === position;
    return isSenderSlot || isReceiverSlot;
  }

  private static async notifyInvoiceSender(
    ctx: Ctx,
    invoiceId: string,
    invoice: InvoiceNotificationData,
    senderMemberId: string
  ) {
    const { data: senderMember } = await CommunityMemberService.getCommunityMemberById(ctx, senderMemberId);
    if (!senderMember) throw new AppError(StatusCodes.NOT_FOUND, "Invoice sender not found");

    await NotificationService.createNotification(ctx, {
      userId: senderMember.user.id,
      namespace: "web-app",
      type: "invoice_created",
      title: "Pool contribution due",
      message: `A pool contribution of ${invoice.amount} ${invoice.currencyCode} is due by ${InvoiceUtils.formatDueDate(invoice.dueDate)}.`,
      data: {
        invoiceId,
        poolId: invoice.invoiceData.pool,
        poolSlotId: invoice.invoiceData.poolSlot,
        turnNumber: invoice.invoiceData.turnNumber,
        amount: invoice.amount,
        currencyCode: invoice.currencyCode,
        dueDate: invoice.dueDate.toISOString(),
      },
    });
  }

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
    const existingInvoices = await InvoiceRepo.getAll(ctx, {
      type: "pool",
      poolSlotId,
      turnNumber: poolSlot.position,
      page: 1,
      limit: 1,
    });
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
    if (existingInvoices.count === 0) {
      await PoolInvoiceService.notifyInvoiceSender(
        ctx,
        invoice.id,
        {
          invoiceData: { pool: pool.id, poolSlot: poolSlotId, turnNumber: poolSlot.position },
          amount: pool.amount,
          currencyCode: pool.currencyCode,
          dueDate: new Date(poolSlot.cycleState.endDate),
        },
        senderMember
      );
    }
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
    await PoolInvoiceService.notifyInvoiceSender(ctx, invoice.id, data, senderMember);
    return { data: InvoiceUtils.sanitize(invoice), message: resp.INVOICE_CREATED };
  }

  static async createPoolStartInvoices(ctx: Ctx, invoices: PoolInvoiceCreateInput[]) {
    const ids: string[] = [];
    for (const data of invoices) {
      const existingInvoices = await InvoiceRepo.getAll(ctx, {
        type: "pool",
        poolSlotId: data.invoiceData.poolSlot,
        turnNumber: data.invoiceData.turnNumber,
        page: 1,
        limit: 1,
      });
      const invoice = await InvoiceRepo.createForPoolSlotTurn(ctx, data);
      if (!invoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_CREATED);
      ids.push(invoice.id);
      if (existingInvoices.count === 0) {
        await PoolInvoiceService.notifyInvoiceSender(ctx, invoice.id, data, data.invoiceData.senderMember);
      }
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

  static async getInvoicesForSlot(ctx: Ctx, poolId: string, poolSlotId: string, memberId: string, position: number) {
    const result = await InvoiceRepo.getAll(ctx, { type: "pool", poolId, memberId, page: 1, limit: 1 }, { paginate: false });
    const data = result.data.filter((invoice) => PoolInvoiceService.isInvoiceForSlot(invoice, poolSlotId, memberId, position));
    return { data, message: resp.INVOICE_RETRIEVED };
  }

  static async updateOutstandingInvoicesForSlot(
    ctx: Ctx,
    poolId: string,
    poolSlotId: string,
    memberId: string,
    position: number,
    accountType: AccountType,
    bankAccountId: string,
    poolAccountReceiver?: { accountType: AccountType; bankAccountId: string }
  ) {
    const result = await InvoiceRepo.getAll(ctx, { type: "pool", poolId, memberId, page: 1, limit: 1 }, { paginate: false });
    let updatedCount = 0;
    for (const invoice of result.data) {
      if (invoice.status !== "pending" && invoice.status !== "partially_paid") continue;
      if (!PoolInvoiceService.isInvoiceForSlot(invoice, poolSlotId, memberId, position)) continue;

      const updateData: IInvoiceInput = {};
      const isOwnSlot = invoice.invoiceData.poolSlot.id === poolSlotId;
      const isOwnTurn = invoice.invoiceData.turnNumber === position;
      // A slot never contributes in its own turn: that invoice is the payout, which is sent from the pool account.
      if (invoice.invoiceData.senderMember.id === memberId && isOwnSlot && !isOwnTurn) {
        updateData.sender = { accountType, bankAccount: bankAccountId };
      }
      if (invoice.invoiceData.receiverMember.id === memberId && isOwnTurn) {
        // Contributions carry the payer's slot and go to the pool account. The payout carries the recipient's own slot.
        updateData.receiver =
          poolAccountReceiver && !isOwnSlot
            ? { accountType: poolAccountReceiver.accountType, bankAccount: poolAccountReceiver.bankAccountId }
            : { accountType, bankAccount: bankAccountId };
      }
      if (!updateData.sender && !updateData.receiver) continue;

      const updatedInvoice = await InvoiceRepo.update(ctx, invoice.id, updateData);
      if (!updatedInvoice) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVOICE_NOT_UPDATED);
      updatedCount += 1;
    }

    return { data: updatedCount, message: resp.INVOICE_UPDATED };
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
