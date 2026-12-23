import { AppError, StatusCodes } from "@packages/core/res-config";
import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetNotificationsQuery } from "../common/notification.dto";
import { NotificationService } from "../services/notification.service";

export class NotificationController {
  static async getMyNotifications(req: Request, res: Response) {
    const { page, limit } = req.query as unknown as Pick<GetNotificationsQuery, "page" | "limit">;
    if (req.ctx.requestSource !== "admin-app" && req.ctx.requestSource !== "web-app") {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Invalid notification request source");
    }
    const query: GetNotificationsQuery = {
      userId: req.ctx.loggedInUser!.id,
      namespace: req.ctx.requestSource,
      page,
      limit,
    };
    const response = await NotificationService.getUserNotifications(req.ctx, query);
    return getApiSuccessResponse(res, response);
  }
}
