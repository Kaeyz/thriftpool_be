import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import { transformIds } from "@packages/core/validation";
import type { GetPoolQuery, IPPool } from "../../common/pool.dto";
import { IPPoolSchema } from "../../zod/pool.zod";
import { Pool } from "../models/pool.model";
import type { IPoolInput, PoolDoc } from "../types/pool.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class PoolRepo {
  static async create(ctx: Ctx, data: IPoolInput): Promise<PoolDoc> {
    return new Pool(data).save({ session: ctx?.session }) as unknown as PoolDoc;
  }

  static getById(ctx: Ctx, id: string): Promise<PoolDoc | null> {
    return Pool.findById(id, {}, { session: ctx?.session });
  }

  static getByIdInCommunity(ctx: Ctx, id: string, communityId: string): Promise<PoolDoc | null> {
    return Pool.findOne({ _id: id, community: communityId }, {}, { session: ctx?.session });
  }

  static async getIdsByCommunity(ctx: Ctx, communityId: string): Promise<string[]> {
    const ids = await Pool.find({ community: communityId }, { _id: 1 }, { session: ctx?.session }).distinct("_id");
    return ids.map((id) => id.toString());
  }

  static async getAll(ctx: Ctx, query: GetPoolQuery) {
    const { search, sortKey, sortDir, paymentInterval, paymentMode, status, memberId, memberIds, communityId } = query;

    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);

    const queryObject: Record<string, unknown> = {};

    if (search) {
      queryObject.$or = [
        { $text: { $search: search } },
        { name: new RegExp(search, "i") },
        { description: new RegExp(search, "i") },
      ];
    }

    if (paymentInterval) queryObject.paymentInterval = paymentInterval;
    if (communityId) queryObject.community = communityId;
    if (status) queryObject.status = status;
    if (paymentMode) queryObject.paymentMode = paymentMode;
    if (memberId) queryObject["poolMembers.member"] = memberId;
    if (memberIds) {
      queryObject["poolMembers.member"] = { $in: transformIds(memberIds), ...(memberId ? { $eq: memberId } : {}) };
    }

    const countQuery = Pool.countDocuments(queryObject, { session: ctx?.session });
    const dataQuery = Pool.find<IPPool>(queryObject, null, { session: ctx?.session })
      .select(parseSelectFromSchema(IPPoolSchema))
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const [data, count] = await Promise.all([dataQuery, countQuery]);

    return { data, count, page, limit };
  }

  static update(ctx: Ctx, id: string, data: IPoolInput): Promise<PoolDoc | null> {
    return Pool.findByIdAndUpdate(id, data, { new: true, session: ctx?.session });
  }

  static addMemberIfMissing(ctx: Ctx, id: string, memberId: string): Promise<PoolDoc | null> {
    return Pool.findOneAndUpdate(
      { _id: id, "poolMembers.member": { $ne: memberId } },
      { $push: { poolMembers: { member: memberId, role: "member" } } },
      { new: true, session: ctx?.session }
    );
  }

  static removeMember(ctx: Ctx, id: string, memberId: string): Promise<PoolDoc | null> {
    return Pool.findByIdAndUpdate(
      id,
      { $pull: { poolMembers: { member: memberId, role: "member" } } },
      { new: true, session: ctx?.session }
    );
  }

  static delete(ctx: Ctx, id: string, communityId: string): Promise<PoolDoc | null> {
    return Pool.findOneAndDelete({ _id: id, community: communityId, status: "initiated" }, { new: true, session: ctx?.session });
  }
}
