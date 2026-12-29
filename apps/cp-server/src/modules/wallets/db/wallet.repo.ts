import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import type { CurrencyCode } from "@packages/core/enums";
import { generateUniqueRef } from "@packages/core/helpers";
import type { GetWalletQuery } from "../common/wallet.dto";
import { WalletUtils } from "../common/wallet.utils";
import { WalletSchema } from "../zod/wallet.zod";
import { Wallet } from "./wallet.model";
import type { IWallet, IWalletInput, WalletDoc } from "./wallet.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class WalletRepo {
  static ensurePlatformWallet(ctx: Ctx, currency: CurrencyCode): Promise<WalletDoc | null> {
    const now = new Date();
    return Wallet.findOneAndUpdate(
      { type: "platform", currency },
      { $setOnInsert: { ref: generateUniqueRef("WLT"), createdAt: now, updatedAt: now } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false, session: ctx.session }
    );
  }

  static async create(ctx: Ctx, data: IWalletInput): Promise<WalletDoc> {
    return new Wallet({ ...data, ref: generateUniqueRef("WLT") }).save({ session: ctx.session });
  }

  static getById(ctx: Ctx, id: string): Promise<WalletDoc | null> {
    return Wallet.findById(id, {}, { session: ctx.session });
  }

  static getByRef(ctx: Ctx, ref: string): Promise<WalletDoc | null> {
    return Wallet.findOne({ ref }, {}, { session: ctx.session });
  }

  static getByCommunityAndCurrency(ctx: Ctx, communityId: string, currency: CurrencyCode): Promise<WalletDoc | null> {
    return Wallet.findOne({ type: "community", community: communityId, currency }, {}, { session: ctx.session });
  }

  static getByUserAndCurrency(ctx: Ctx, userId: string, currency: CurrencyCode): Promise<WalletDoc | null> {
    return Wallet.findOne({ type: "user", user: userId, currency }, {}, { session: ctx.session });
  }

  static async getAll(ctx: Ctx, query: GetWalletQuery) {
    const { type, userId, communityId, currency, status, ref, search, sortKey, sortDir } = query;

    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);
    const queryObject: Record<string, unknown> = {};

    if (type) queryObject.type = type;
    if (userId) queryObject.user = userId;
    if (communityId) queryObject.community = communityId;
    if (currency) queryObject.currency = currency;
    if (status) queryObject.status = status;
    if (ref) queryObject.ref = ref;
    if (search) {
      const pattern = new RegExp(RegExp.escape(search), "i");
      queryObject.$or = [{ ref: pattern }, { "kyc.data.value": pattern }];
    }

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
