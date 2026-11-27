import { AppError, StatusCodes } from "@packages/core/res-config";
import type { GetPricingPlanQuery, PricingPlanInput } from "../common/pricing-plan.dto";
import * as responses from "../common/pricing-plan.res";
import { PricingPlanUtils } from "../common/pricing-plan.utils";
import { PricingPlanRepository } from "../db/pricing-plan.repo";
import type { IUpdatePricingPlan } from "../db/pricing-plan.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class PricingPlanApiService {
  static #getPricingPlanKey(planName: string) {
    return planName.trim().toLowerCase().replace(/\s+/g, "_");
  }

  static async createPricingPlan(ctx: Ctx, pricingPlanData: PricingPlanInput) {
    const planKey = this.#getPricingPlanKey(pricingPlanData.name);
    let pricingPlan = await PricingPlanRepository.getByKey(ctx, planKey);
    if (pricingPlan) throw new AppError(StatusCodes.BAD_REQUEST, responses.PRICING_PLAN_WITH_NAME_EXIST);

    pricingPlan = await PricingPlanRepository.create(ctx, { ...pricingPlanData, key: planKey });
    return { data: PricingPlanUtils.sanitize(pricingPlan), message: responses.PRICING_PLAN_CREATED };
  }

  static async getPricingPlans(ctx: Ctx, query: GetPricingPlanQuery) {
    const pricingPlans = await PricingPlanRepository.getAll(ctx, query);
    return { data: pricingPlans, message: responses.PRICING_PLANS_RETRIEVED };
  }

  static async updatePricingPlan(ctx: Ctx, pricingPlanId: string, pricingPlanData: PricingPlanInput) {
    const updateData: IUpdatePricingPlan = {
      ...pricingPlanData,
      ...(pricingPlanData.name ? { key: this.#getPricingPlanKey(pricingPlanData.name) } : {}),
    };
    if (updateData.key) {
      const existing = await PricingPlanRepository.getByKey(ctx, updateData.key);
      if (existing && existing.id !== pricingPlanId) {
        throw new AppError(StatusCodes.BAD_REQUEST, responses.PRICING_PLAN_WITH_NAME_EXIST);
      }
    }

    const pricingPlan = await PricingPlanRepository.update(ctx, pricingPlanId, updateData);
    if (!pricingPlan) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND);

    return { data: PricingPlanUtils.sanitize(pricingPlan), message: responses.PRICING_PLAN_UPDATED };
  }

  static async deletePricingPlan(ctx: Ctx, pricingPlanId: string) {
    const pricingPlan = await PricingPlanRepository.getById(ctx, pricingPlanId);
    if (!pricingPlan) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND);
    if (pricingPlan.isDefaultPlan) throw new AppError(StatusCodes.BAD_REQUEST, responses.CANNOT_DELETE_DEFAULT_PLAN);

    const deleted = await PricingPlanRepository.delete(ctx, pricingPlanId);
    if (!deleted) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND);
    const message = responses.PRICING_PLAN_DELETED;
    return { data: null, message };
  }

  static async getPricingPlanById(ctx: Ctx, pricingPlanId: string) {
    const pricingPlan = await PricingPlanRepository.getById(ctx, pricingPlanId);
    if (!pricingPlan) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND);
    return { data: PricingPlanUtils.sanitize(pricingPlan), message: responses.PRICING_PLAN_RETRIEVED };
  }

  static async setDefaultPricingPlan(ctx: Ctx, pricingPlanId: string) {
    let pricingPlan = await PricingPlanRepository.getById(ctx, pricingPlanId);
    if (!pricingPlan) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND);
    if (pricingPlan.isDefaultPlan) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_ALREADY_DEFAULT);

    const defaultPlans = await PricingPlanRepository.getAll(ctx, { isDefaultPlan: "true", limit: 1 });
    if (defaultPlans.count > 0) {
      const defaultPlan = defaultPlans.data[0];
      await PricingPlanRepository.update(ctx, defaultPlan.id, { isDefaultPlan: false });
    }

    pricingPlan = await PricingPlanRepository.update(ctx, pricingPlan.id, { isDefaultPlan: true });
    if (!pricingPlan) throw new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND);
    return { data: PricingPlanUtils.sanitize(pricingPlan), message: responses.DEFAULT_PLAN_SET };
  }
}
