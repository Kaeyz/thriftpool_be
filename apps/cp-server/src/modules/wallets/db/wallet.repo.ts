import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import { generateUniqueRef } from "@packages/core/helpers";
import type { GetWalletQuery } from "../common/wallet.dto";
import { WalletUtils } from "../common/wallet.utils";
import { WalletSchema } from "../zod/wallet.zod";
import { Wallet } from "./wallet.model";
import type { IWallet, IWalletInput, WalletDoc } from "./wallet.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class WalletRepo {
  static async create(ctx: Ctx, data: IWalletInput): Promise<WalletDoc> {
    return new Wallet({ ...data, ref: generateUniqueRef("WLT") }).save({ session: ctx.session });
  }

  static getById(ctx: Ctx, id: string): Promise<WalletDoc | null> {
    return Wallet.findById(id, {}, { session: ctx.session });
  }

  static getByRef(ctx: Ctx, ref: string): Promise<WalletDoc | null> {
    return Wallet.findOne({ ref }, {}, { session: ctx.session });
  }

  static async getAll(ctx: Ctx, query: GetWalletQuery) {
    const { type, userId, communityId, currency, status, ref, sortKey, sortDir } = query;

    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);
    const queryObject: Record<string, unknown> = {};

    if (type) queryObject.type = type;
    if (userId) queryObject.user = userId;
    if (communityId) queryObject.community = communityId;
    if (currency) queryObject.currency = currency;
    if (status) queryObject.status = status;
    if (ref) queryObject.ref = ref;

    const countQuery = Wallet.countDocuments(queryObject, { session: ctx.session });
    const dataQuery = Wallet.find(queryObject, null, { session: ctx.session })
      .select(parseSelectFromSchema(WalletSchema))
      .skip(skip)
      .limit(limit)
      .sort(sort)
      .transform((wallets) => wallets.map(WalletUtils.sanitize));

    const [data, count] = await Promise.all([dataQuery, countQuery]);

    return { data, count, page, limit };
  }

  static update(ctx: Ctx, id: string, data: Partial<Pick<IWallet, "status" | "kyc">>): Promise<WalletDoc | null> {
    const update: Partial<Pick<IWallet, "status" | "kyc">> = {};
    if (data.status !== undefined) update.status = data.status;
    if (data.kyc !== undefined) update.kyc = data.kyc;
    return Wallet.findByIdAndUpdate(id, update, { new: true, runValidators: true, session: ctx.session });
  }
}
