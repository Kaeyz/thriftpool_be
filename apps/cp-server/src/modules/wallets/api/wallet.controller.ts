import { AppError, StatusCodes } from "@packages/core/res-config";
import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetWalletQuery } from "../common/wallet.dto";
import * as resp from "../common/wallet.res";
import { CommunityWalletService } from "../services/community-wallet.service";
import { UserWalletService } from "../services/user-wallet.service";
import { WalletService } from "../services/wallet.service";

export class WalletController {
  static async getMyWallets(req: Request, res: Response) {
    const userId = req.ctx.loggedInUser?.id;
    if (!userId) throw new AppError(StatusCodes.UNAUTHENTICATED, resp.USER_CONTEXT_REQUIRED);
    const { page, limit, currency, status, ref, search, sortKey, sortDir } = req.query as GetWalletQuery;
    const query: GetWalletQuery = { page, limit, currency, status, ref, search, sortKey, sortDir, type: "user", userId };
    const serviceResponse = await WalletService.getWallets(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getCommunityWallets(req: Request, res: Response) {
    const communityId = req.ctx.community?.id;
    if (!communityId) throw new AppError(StatusCodes.BAD_REQUEST, resp.COMMUNITY_CONTEXT_REQUIRED);
    const { page, limit, currency, status, ref, search, sortKey, sortDir } = req.query as GetWalletQuery;
    const query: GetWalletQuery = {
      page,
      limit,
      currency,
      status,
      ref,
      search,
      sortKey,
      sortDir,
      type: "community",
      communityId,
    };
    const serviceResponse = await WalletService.getWallets(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getPlatformWallets(req: Request, res: Response) {
    const { page, limit, currency, status, ref, search, sortKey, sortDir } = req.query as GetWalletQuery;
    const query: GetWalletQuery = { page, limit, currency, status, ref, search, sortKey, sortDir, type: "platform" };
    const serviceResponse = await WalletService.getWallets(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getWallets(req: Request, res: Response) {
    const { page, limit, type, userId, communityId, currency, status, ref, search, sortKey, sortDir } =
      req.query as GetWalletQuery;
    const query: GetWalletQuery = { page, limit, type, userId, communityId, currency, status, ref, search, sortKey, sortDir };
    const serviceResponse = await WalletService.getWallets(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async createCommunityWallet(req: Request, res: Response) {
    const serviceResponse = await CommunityWalletService.createCommunityWallet(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async createUserWallet(req: Request, res: Response) {
    const serviceResponse = await UserWalletService.createUserWallet(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }
}
