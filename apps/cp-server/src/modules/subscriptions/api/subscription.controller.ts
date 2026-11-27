import { AppError, StatusCodes } from "@packages/core/res-config";
import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetSubscriptionQuery, GetWebAppSubscriptionQuery } from "../common/subscription.dto";
import * as responses from "../common/subscription.res";
import { SubscriptionService } from "../services/subscription.service";

export class SubscriptionController {
  static async createSubscription(req: Request, res: Response) {
    const serviceResponse = await SubscriptionService.createSubscription(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async subscribeToPlan(req: Request, res: Response) {
    const serviceResponse = await SubscriptionService.createSubscriptionForCurrentCommunity(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getSubscriptions(req: Request, res: Response) {
    const { communityId, limit, page, pricingPlanId, sortDir, sortKey, status } = req.query as GetSubscriptionQuery;
    const query: GetSubscriptionQuery = { communityId, limit, page, pricingPlanId, sortDir, sortKey, status };
    const serviceResponse = await SubscriptionService.getSubscriptions(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getCurrentCommunitySubscriptions(req: Request, res: Response) {
    const communityId = req.ctx.community?.id;
    if (!communityId) throw new AppError(StatusCodes.BAD_REQUEST, responses.COMMUNITY_CONTEXT_REQUIRED);
    const { limit, page, pricingPlanId, sortDir, sortKey, status } = req.query as GetWebAppSubscriptionQuery;
    const query: GetSubscriptionQuery = { communityId, limit, page, pricingPlanId, sortDir, sortKey, status };
    const serviceResponse = await SubscriptionService.getSubscriptions(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getSubscription(req: Request, res: Response) {
    const serviceResponse = await SubscriptionService.getSubscription(req.ctx, req.params.id as string);
    return getApiSuccessResponse(res, serviceResponse);
  }
}
