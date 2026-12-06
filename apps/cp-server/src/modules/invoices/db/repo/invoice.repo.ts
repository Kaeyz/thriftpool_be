import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import { generateUniqueRef } from "@packages/core/helpers";
import type { GetAllOptions } from "@packages/core/types";
import { transformIds } from "@packages/core/validation";
import type { GetInvoicesQuery, IPInvoice, PoolInvoiceCreateInput } from "../../common/invoice.dto";
import { IPInvoiceSchema } from "../../zod/invoice.zod";
import { Invoice } from "../models/invoice.model";
import type { IInvoiceInput, InvoiceDoc } from "../types/invoice.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class InvoiceRepo {
  static async create(ctx: Ctx, data: IInvoiceInput): Promise<InvoiceDoc> {
    return new Invoice({ ...data, ref: generateUniqueRef("INV") }).save({ session: ctx?.session }) as unknown as InvoiceDoc;
  }

  static getById(ctx: Ctx, id: string): Promise<InvoiceDoc | null> {
    return Invoice.findById(id, {}, { session: ctx?.session });
  }

  static getByIdInPools(ctx: Ctx, id: string, poolIds: string[]): Promise<InvoiceDoc | null> {
    return Invoice.findOne(
      { _id: id, type: "pool", "invoiceData.pool": { $in: transformIds(poolIds) } },
      {},
      { session: ctx?.session }
    );
  }

  static createForPoolSlotTurn(ctx: Ctx, data: PoolInvoiceCreateInput): Promise<InvoiceDoc | null> {
    return Invoice.findOneAndUpdate(
      { type: "pool", "invoiceData.poolSlot": data.invoiceData.poolSlot, "invoiceData.turnNumber": data.invoiceData.turnNumber },
      { $setOnInsert: { ...data, ref: generateUniqueRef("INV") } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true, session: ctx?.session }
    );
  }

  static async applyRemittance(ctx: Ctx, invoiceId: string, transactionId: string, amount: number): Promise<InvoiceDoc | null> {
    const invoice = await Invoice.findOneAndUpdate(
      {
        _id: invoiceId,
        status: { $in: ["pending", "partially_paid"] },
        $expr: { $lte: [{ $add: [{ $ifNull: ["$remittedAmount", 0] }, amount] }, "$amount"] },
      },
      { $inc: { remittedAmount: amount }, $addToSet: { transactions: transactionId } },
      { new: true, runValidators: true, session: ctx?.session }
    );
    if (!invoice) return null;

    const isPaid = (invoice.remittedAmount ?? 0) >= invoice.amount;
    return Invoice.findByIdAndUpdate(
      invoiceId,
      {
        $set: { status: isPaid ? "paid" : "partially_paid", ...(isPaid ? { paidAt: new Date() } : {}) },
        ...(!isPaid ? { $unset: { paidAt: 1 } } : {}),
      },
      { new: true, runValidators: true, session: ctx?.session }
    );
  }

  static async getAll(ctx: Ctx, query: GetInvoicesQuery, options: GetAllOptions = {}) {
    const { poolId, poolIds, poolSlotId, memberId, memberIds, type, status, turnNumber, sortKey, sortDir } = query;
    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const queryObject: Record<string, unknown> = {};

    if (type) queryObject.type = type;
    if (poolIds) {
      const normalizedPoolIds = transformIds(poolIds);
      queryObject["invoiceData.pool"] = { $in: poolId ? normalizedPoolIds.filter((id) => id === poolId) : normalizedPoolIds };
    } else if (poolId) queryObject["invoiceData.pool"] = poolId;
    if (poolSlotId) queryObject["invoiceData.poolSlot"] = poolSlotId;
    if (status) queryObject.status = status;
    if (turnNumber) queryObject["invoiceData.turnNumber"] = turnNumber;
    if (memberId || memberIds) {
      const ids = memberIds ? transformIds(memberIds) : memberId ? transformIds(memberId) : [];
      const scopedIds = memberId && memberIds ? ids.filter((id) => id === memberId) : ids;
      queryObject.$or = [
        { "invoiceData.senderMember": { $in: scopedIds } },
        { "invoiceData.receiverMember": { $in: scopedIds } },
      ];
    }

    const dataQuery = Invoice.find<IPInvoice>(queryObject, null, { session: ctx?.session })
      .select(parseSelectFromSchema(IPInvoiceSchema))
      .sort(buildSortObject(sortKey, sortDir));
    if (options.paginate !== false) dataQuery.skip(skip).limit(limit);
    const countQuery = Invoice.countDocuments(queryObject, { session: ctx?.session });
    const [data, count] = ctx?.session ? [await dataQuery, await countQuery] : await Promise.all([dataQuery, countQuery]);
    return { data, count, page, limit };
  }

  static update(ctx: Ctx, id: string, data: IInvoiceInput): Promise<InvoiceDoc | null> {
    return Invoice.findByIdAndUpdate(id, data, { new: true, runValidators: true, session: ctx?.session });
  }

  static delete(ctx: Ctx, id: string): Promise<InvoiceDoc | null> {
    return Invoice.findByIdAndDelete(id, { session: ctx?.session });
  }
}
