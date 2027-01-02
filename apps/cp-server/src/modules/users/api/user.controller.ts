import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetUsersQuery } from "../common/user.dto";
import { AdminAccountService } from "../services/admin-account.service";
import { UserService } from "../services/user.service";

export class UserController {
  static async requestAccountVerification(req: Request, res: Response) {
    const serviceResponse = await UserService.requestAccountVerification(req.ctx);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async updateMyProfile(req: Request, res: Response) {
    const serviceResponse = await UserService.updateMyProfile(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async updateMyEmail(req: Request, res: Response) {
    const serviceResponse = await UserService.updateMyEmail(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async updateMyPassword(req: Request, res: Response) {
    const serviceResponse = await UserService.updateMyPassword(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getUsers(req: Request, res: Response) {
    const { search, limit, page, isSuspended, sortDir, sortKey } = req.query as GetUsersQuery;
    const query: GetUsersQuery = { search, limit, page, userType: "user", isSuspended, sortDir, sortKey };
    const serviceResponse = await UserService.getUsers(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getAdmins(req: Request, res: Response) {
    const { search, limit, page, isSuspended, sortDir, sortKey } = req.query as GetUsersQuery;
    const query: GetUsersQuery = { search, limit, page, isSuspended, sortDir, sortKey, userType: "admin" };
    return getApiSuccessResponse(res, await AdminAccountService.getAdmins(req.ctx, query));
  }

  static async inviteAdmin(req: Request, res: Response) {
    return getApiSuccessResponse(res, await AdminAccountService.inviteAdmin(req.ctx, req.body));
  }

  static async resendAdminInvite(req: Request, res: Response) {
    return getApiSuccessResponse(res, await AdminAccountService.resendAdminInvite(req.ctx, req.params.id as string));
  }

  static async deleteUnverifiedUser(req: Request, res: Response) {
    return getApiSuccessResponse(res, await AdminAccountService.deleteUnverifiedUser(req.ctx, req.params.id as string));
  }

  static async setUserRoles(req: Request, res: Response) {
    return getApiSuccessResponse(res, await AdminAccountService.setUserRoles(req.ctx, req.params.id as string, req.body));
  }

  static async suspendUser(req: Request, res: Response) {
    return getApiSuccessResponse(res, await AdminAccountService.suspendUser(req.ctx, req.params.id as string));
  }

  static async activateUser(req: Request, res: Response) {
    return getApiSuccessResponse(res, await AdminAccountService.activateUser(req.ctx, req.params.id as string));
  }

  static async removeMyPicture(req: Request, res: Response) {
    return getApiSuccessResponse(res, await UserService.removeMyPicture(req.ctx));
  }

  static async updateMyNotificationPreference(req: Request, res: Response) {
    const serviceResponse = await UserService.updateMyNotificationPreference(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }
}
