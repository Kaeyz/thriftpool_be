import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { MyNotificationsQuerySchema } from "../zod/notification.zod";
import { NotificationController } from "./notification.controller";
import { useApiCtx } from "@/runtime/http/config/http-context";

export const notificationRouter = (rootPath: string, router: Router) => {
  router.get(
    `${rootPath}/notifications`,
    useApiCtx({ authenticate: true }),
    validateHttpInput(MyNotificationsQuerySchema, "query"),
    catchHttpError(NotificationController.getMyNotifications)
  );
  return router;
};
