import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetCommunityPoolQuery, GetPoolQuery } from "../common/pool.dto";
import { PoolService } from "../services/pool.service";
import { allCommunityAdmin } from "@/lib/definitions/roles";

export class PoolController {
  static async createPool(req: Request, res: Response) {
    const serviceResponse = await PoolService.createPool(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getPools(req: Request, res: Response) {
    const communityId = req.ctx.community!.id;
    const communityMember = req.ctx.communityMember!;
    const memberIsAdmin = allCommunityAdmin.includes(communityMember.role);
    const { limit, page, sortKey, sortDir, memberId, search, status, paymentInterval, paymentMode } = req.query as GetPoolQuery;
    const query: GetCommunityPoolQuery = {
      limit,
      page,
      sortKey,
      sortDir,
      memberId: memberIsAdmin ? memberId : communityMember.id,
      search,
      status,
      paymentInterval,
      paymentMode,
      communityId,
      memberIsAdmin,
    };
    const serviceResponse = await PoolService.getPools(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getMyPools(req: Request, res: Response) {
    const { limit, page, sortKey, sortDir, search, status, paymentInterval, paymentMode, communityId } =
      req.query as GetPoolQuery;
    const query: GetPoolQuery = {
      limit,
      page,
      sortKey,
      sortDir,
      search,
      status,
      paymentInterval,
      paymentMode,
      communityId,
    };
    const serviceResponse = await PoolService.getMyPools(req.ctx, req.ctx.loggedInUser!.id, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getPool(req: Request, res: Response) {
    const serviceResponse = await PoolService.getPool(req.ctx, req.params.id as string, { notFound: true });
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async updatePool(req: Request, res: Response) {
    const poolId = req.params?.id as string;
    const serviceResponse = await PoolService.updatePool(req.ctx, poolId, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async startPool(req: Request, res: Response) {
    const serviceResponse = await PoolService.startPool(req.ctx, req.params.id as string);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async startNextPool(req: Request, res: Response) {
    const serviceResponse = await PoolService.startNextPool(req.ctx, req.params.id as string);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async deletePool(req: Request, res: Response) {
    const serviceResponse = await PoolService.deletePool(req.ctx, req.params.id as string);
    return getApiSuccessResponse(res, serviceResponse);
  }
}
