import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import { generateUniqueRef } from "@packages/core/helpers";
import type { GetAllOptions } from "@packages/core/types";
import { transformIds } from "@packages/core/validation";
import type { GetTransactionsQuery, IPTransaction, TransactionStatus } from "../../common/transaction.dto";
import { IPTransactionSchema } from "../../zod/transaction.zod";
import { Transaction } from "../models/transaction.model";
import type { ITransactionInput, TransactionDoc } from "../types/transaction.types";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { AssetReferenceSchema } from "@/modules/assets";

export class TransactionRepo {
  static async create(ctx: Ctx, data: ITransactionInput): Promise<TransactionDoc> {
    const transaction = await new Transaction({ ...data, ref: generateUniqueRef("TXN") }).save({
      session: ctx?.session,
    });
    if (data.proof) await transaction.populate({ path: "proof", select: parseSelectFromSchema(AssetReferenceSchema) });
    return transaction as unknown as TransactionDoc;
  }

  static getById(ctx: Ctx, id: string): Promise<TransactionDoc | null> {
    return Transaction.findById<TransactionDoc>(id, {}, { session: ctx?.session });
  }

  static async getAll(ctx: Ctx, query: GetTransactionsQuery, options: GetAllOptions = {}) {
    const { invoiceId, invoiceIds = [], status, sortKey, sortDir } = query;
    const normalizedInvoiceIds = transformIds(invoiceIds);
    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);
    const queryObject: Record<string, unknown> = { invoice: { $in: normalizedInvoiceIds } };

    if (invoiceId) {
      const [normalizedInvoiceId] = transformIds(invoiceId);
      queryObject.invoice = normalizedInvoiceIds.includes(normalizedInvoiceId) ? normalizedInvoiceId : { $in: [] };
    }
    if (status) queryObject.status = status;

    const dataQuery = Transaction.find<IPTransaction>(queryObject, null, { session: ctx?.session })
      .select(parseSelectFromSchema(IPTransactionSchema))
      .sort(sort);
    if (options.paginate !== false) dataQuery.skip(skip).limit(limit);
    const countQuery = Transaction.countDocuments(queryObject, { session: ctx?.session });
    const [data, count] = ctx?.session ? [await dataQuery, await countQuery] : await Promise.all([dataQuery, countQuery]);

    return { data, count, page, limit };
  }

  static async getUnsettledAmountByInvoice(ctx: Ctx, invoiceId: string): Promise<number> {
    const transactions = await Transaction.find(
      { invoice: invoiceId, status: { $in: ["pending", "awaiting_proof", "pending_approval"] } },
      null,
      { session: ctx?.session }
    );
    return transactions.reduce((total, transaction) => total + transaction.amount, 0);
  }

  static async hasUnsettledByInvoiceIds(ctx: Ctx, invoiceIds: string[]): Promise<boolean> {
    const normalizedInvoiceIds = transformIds(invoiceIds);
    if (normalizedInvoiceIds.length === 0) return false;

    const transaction = await Transaction.findOne(
      {
        invoice: { $in: normalizedInvoiceIds },
        status: { $in: ["pending", "awaiting_proof", "pending_approval"] },
      },
      { _id: 1 },
      { session: ctx?.session }
    );
    return transaction !== null;
  }

  static updateByStatus(
    ctx: Ctx,
    id: string,
    status: TransactionStatus,
    data: ITransactionInput
  ): Promise<TransactionDoc | null> {
    return Transaction.findOneAndUpdate<TransactionDoc>(
      { _id: id, status },
      { $set: data },
      { new: true, runValidators: true, session: ctx?.session }
    );
  }

  static update(ctx: Ctx, id: string, data: ITransactionInput): Promise<TransactionDoc | null> {
    return Transaction.findByIdAndUpdate<TransactionDoc>(id, data, { new: true, runValidators: true, session: ctx?.session });
  }

  static delete(ctx: Ctx, id: string): Promise<TransactionDoc | null> {
    return Transaction.findByIdAndDelete<TransactionDoc>(id, { session: ctx?.session });
  }
}
