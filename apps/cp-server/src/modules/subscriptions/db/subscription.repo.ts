import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import type { GetSubscriptionQuery, IPSubscription } from "../common/subscription.dto";
import { IPSubscriptionSchema, SubscriptionStatusSchema } from "../common/subscription.zod";
import { SubscriptionModel } from "./subscription";
import type { ISubscriptionInput, SubscriptionDoc } from "./subscription.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class SubscriptionRepository {
  static async create(ctx: Ctx, data: ISubscriptionInput): Promise<SubscriptionDoc> {
    return new SubscriptionModel(data).save({ session: ctx?.session }) as unknown as SubscriptionDoc;
  }

  static getById(ctx: Ctx, id: string): Promise<SubscriptionDoc | null> {
    return SubscriptionModel.findById(id, {}, { session: ctx?.session });
  }

  static getCommunityActiveSubscription(ctx: Ctx, communityId: string): Promise<SubscriptionDoc | null> {
    return SubscriptionModel.findOne(
      { community: communityId, status: SubscriptionStatusSchema.enum.active },
      {},
      { session: ctx?.session }
    );
  }

  static update(
    ctx: Ctx,
    id: string,
    data: Partial<Pick<ISubscriptionInput, "status" | "autoRenew" | "nextBillingDate">>
  ): Promise<SubscriptionDoc | null> {
    return SubscriptionModel.findByIdAndUpdate(id, data, { new: true, session: ctx?.session });
  }

  static async getAll(ctx: Ctx, query: GetSubscriptionQuery) {
    const { status, communityId, pricingPlanId, sortDir, sortKey } = query;
    const { page, limit, skip } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);

    const queryObject: Record<string, unknown> = {};
    if (status) queryObject.status = status;
    if (communityId) queryObject.community = communityId;
    if (pricingPlanId) queryObject.pricingPlan = pricingPlanId;

    const countQuery = SubscriptionModel.countDocuments(queryObject, { session: ctx?.session });
    const dataQuery = SubscriptionModel.find<IPSubscription>(queryObject, null, { session: ctx?.session })
      .select(parseSelectFromSchema(IPSubscriptionSchema))
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const [data, count] = await Promise.all([dataQuery, countQuery]);
    return { data, count, page, limit };
  }
}
