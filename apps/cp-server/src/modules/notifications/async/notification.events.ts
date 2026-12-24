import { AppError, StatusCodes } from "@packages/core/res-config";
import { formatZodErrors } from "@packages/core/validation";
import type { SocketConnection } from "@packages/runtime/socket";
import type { NotificationNamespace } from "../common/notification.dto";
import * as resp from "../common/notification.res";
import { NotificationService } from "../services/notification.service";
import { NotificationReadEventSchema, NotificationSuccessEventSchema } from "../zod/notification.zod";
import { DB } from "@/config/db";
import type { Ctx } from "@/lib/ctx/ctx.types";

export const registerNotificationEvents = (socket: SocketConnection, namespace: NotificationNamespace) => {
  const run = (prepare: () => (ctx: Ctx, userId: string) => Promise<unknown>) => {
    void (async () => {
      const action = prepare();
      const ctx: Ctx | undefined = socket.data.ctx;
      if (!ctx?.loggedInUser) throw new AppError(StatusCodes.UNAUTHENTICATED);
      await DB.connectDB();
      try {
        await action(ctx, ctx.loggedInUser.id);
      } finally {
        DB.disconnectDB();
      }
    })().catch((error: unknown) => {
      if (error instanceof AppError) {
        socket.emit("notification:error", error);
      } else {
        // eslint-disable-next-line no-console
        console.error("Notification socket event failed:", error);
        socket.emit("notification:error", new AppError(StatusCodes.INTERNAL_SERVER_ERROR, resp.NOTIFICATION_UPDATE_FAILED));
      }
    });
  };

  socket.on("notification:success", (payload: unknown) => {
    run(() => {
      const result = NotificationSuccessEventSchema.safeParse(payload);
      if (!result.success)
        throw new AppError(StatusCodes.INVALID_INPUT, resp.INVALID_NOTIFICATION_EVENT, formatZodErrors(result.error));
      return (ctx, userId) =>
        NotificationService.markDelivered(ctx, result.data.notificationId, userId, namespace, result.data.channel);
    });
  });

  socket.on("notification:read", (payload: unknown) => {
    run(() => {
      const result = NotificationReadEventSchema.safeParse(payload);
      if (!result.success)
        throw new AppError(StatusCodes.INVALID_INPUT, resp.INVALID_NOTIFICATION_EVENT, formatZodErrors(result.error));
      return (ctx, userId) => NotificationService.markRead(ctx, result.data.notificationID, userId, namespace);
    });
  });
};
