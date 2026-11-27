import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import { pricingFeaturesOptions } from "../common/pricing-plan.const";
import type { GetPricingPlanQuery } from "../common/pricing-plan.dto";
import { PricingPlanApiService } from "../services/pricing-plan.service";

export class PricingPlanController {
  static async getPricingFeaturesOptions(_req: Request, res: Response) {
    return getApiSuccessResponse(res, { data: pricingFeaturesOptions });
  }

  static async createPricingPlan(req: Request, res: Response) {
    const serviceResponse = await PricingPlanApiService.createPricingPlan(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getPricingPlans(req: Request, res: Response) {
    const { search, limit, page, type, isDefaultPlan, sortDir, sortKey } = req.query as GetPricingPlanQuery;
    const query = { search, limit, page, type, isDefaultPlan, sortDir, sortKey };
    const serviceResponse = await PricingPlanApiService.getPricingPlans(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getGeneralPricingPlans(req: Request, res: Response) {
    const { search, limit, page, isDefaultPlan, sortDir, sortKey } = req.query as GetPricingPlanQuery;
    const query: GetPricingPlanQuery = { type: "general", search, limit, page, isDefaultPlan, sortDir, sortKey };
    const serviceResponse = await PricingPlanApiService.getPricingPlans(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async updatedPricingPlan(req: Request, res: Response) {
    const serviceResponse = await PricingPlanApiService.updatePricingPlan(req.ctx, req.params.id as string, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async deletePricingPlan(req: Request, res: Response) {
    const serviceResponse = await PricingPlanApiService.deletePricingPlan(req.ctx, req.params.id as string);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async setDefaultPricingPlan(req: Request, res: Response) {
    const serviceResponse = await PricingPlanApiService.setDefaultPricingPlan(req.ctx, req.params.id as string);
    return getApiSuccessResponse(res, serviceResponse);
  }
}
