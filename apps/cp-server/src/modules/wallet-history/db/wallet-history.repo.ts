import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import { AppError, StatusCodes } from "@packages/core/res-config";
import type { GetWalletHistoryQuery } from "../common/wallet-history.dto";
import { WalletHistoryUtils } from "../common/wallet-history.utils";
import { WalletHistorySchema } from "../zod/wallet-history.zod";
import { WalletHistory } from "./wallet-history.model";
import type { IWalletHistoryInput, WalletHistoryDoc } from "./wallet-history.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class WalletHistoryRepo {
  static async create(ctx: Ctx, data: IWalletHistoryInput): Promise<WalletHistoryDoc> {
    return new WalletHistory(data).save({ session: ctx.session });
  }

  static getById(ctx: Ctx, id: string): Promise<WalletHistoryDoc | null> {
    return WalletHistory.findById(id, {}, { session: ctx.session });
  }

  static async getAll(ctx: Ctx, query: GetWalletHistoryQuery) {
    const { walletId, type, reference, sortKey, sortDir } = query;
    if (!walletId) throw new AppError(StatusCodes.INVALID_INPUT, "Wallet ID is required");

    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);
    const queryObject: Record<string, unknown> = { wallet: walletId };
    if (type) queryObject.type = type;
    if (reference) queryObject.reference = reference;

    const countQuery = WalletHistory.countDocuments(queryObject, { session: ctx.session });
    const dataQuery = WalletHistory.find<WalletHistoryDoc>(queryObject, null, { session: ctx.session })
      .select(parseSelectFromSchema(WalletHistorySchema))
      .skip(skip)
      .limit(limit)
      .sort(sort)
      .transform((data) => data.map(WalletHistoryUtils.sanitize));

    const [data, count] = await Promise.all([dataQuery, countQuery]);

    return { data, count, page, limit };
  }
}
