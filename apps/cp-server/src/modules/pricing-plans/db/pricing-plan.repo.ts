import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import type { GetPricingPlanQuery, IPPricingPlan } from "../common/pricing-plan.dto";
import { IPPricingPlanSchema } from "../common/pricing-plan.zod";
import { PricingPlan } from "./pricing-plan";
import type { IPricingPlanInput, PricingPlanDoc, IUpdatePricingPlan } from "./pricing-plan.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class PricingPlanRepository {
  static async create(ctx: Ctx, newPricingPlan: IPricingPlanInput): Promise<PricingPlanDoc> {
    return new PricingPlan(newPricingPlan).save({ session: ctx?.session }) as unknown as PricingPlanDoc;
  }

  static async getById(ctx: Ctx, id: string): Promise<PricingPlanDoc | null> {
    return PricingPlan.findById(id, {}, { session: ctx?.session });
  }

  static async getByKey(ctx: Ctx, key: string): Promise<PricingPlanDoc | null> {
    return PricingPlan.findOne({ key }, {}, { session: ctx?.session });
  }

  static async update(ctx: Ctx, id: string, pricingPlanData: IUpdatePricingPlan): Promise<PricingPlanDoc | null> {
    return PricingPlan.findByIdAndUpdate(id, pricingPlanData, { new: true, session: ctx?.session });
  }

  static async delete(ctx: Ctx, id: string): Promise<PricingPlanDoc | null> {
    return PricingPlan.findByIdAndDelete(id, { session: ctx?.session });
  }

  static async getAll(ctx: Ctx, query: GetPricingPlanQuery) {
    const { search, type, isDefaultPlan, sortDir, sortKey } = query;

    const { page, limit, skip } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);

    const queryObject: Record<string, unknown> = {};
    if (search) queryObject.$text = { $search: search };
    if (type) queryObject.type = type;
    if (isDefaultPlan) queryObject.isDefaultPlan = isDefaultPlan === "true" ? true : false;

    const countQuery = PricingPlan.countDocuments(queryObject, { session: ctx?.session });
    const dataQuery = PricingPlan.find<IPPricingPlan>(queryObject, null, { session: ctx?.session })
      .select(parseSelectFromSchema(IPPricingPlanSchema))
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const [data, count] = await Promise.all([dataQuery, countQuery]);

    return { data, count, page, limit };
  }
}
