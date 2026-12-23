import { AppError, StatusCodes } from "@packages/core/res-config";
import { formatZodErrors } from "@packages/core/validation";
import type { SocketConnection } from "@packages/runtime/socket";
import type { NotificationNamespace } from "../common/notification.dto";
import { NotificationService } from "../services/notification.service";
import { NotificationReadEventSchema, NotificationSuccessEventSchema } from "../zod/notification.zod";
import { DB } from "@/config/db";
import type { Ctx } from "@/lib/ctx/ctx.types";

export const registerNotificationEvents = (socket: SocketConnection, namespace: NotificationNamespace) => {
  const run = (action: (ctx: Ctx, userId: string) => Promise<unknown>) => {
    void (async () => {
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
        socket.emit("notification:error", { message: error.message, data: error.data });
      } else {
        // eslint-disable-next-line no-console
        console.error("Notification socket event failed:", error);
        socket.emit("notification:error", { message: "Notification update failed" });
      }
    });
  };

  socket.on("notification:success", (payload: unknown) => {
    const result = NotificationSuccessEventSchema.safeParse(payload);
    if (!result.success) {
      socket.emit("notification:error", { message: "Invalid notification event", data: formatZodErrors(result.error) });
      return;
    }
    run((ctx, userId) =>
      NotificationService.markDelivered(ctx, result.data.notificationId, userId, namespace, result.data.channel)
    );
  });

  socket.on("notification:read", (payload: unknown) => {
    const result = NotificationReadEventSchema.safeParse(payload);
    if (!result.success) {
      socket.emit("notification:error", { message: "Invalid notification event", data: formatZodErrors(result.error) });
      return;
    }
    run((ctx, userId) => NotificationService.markRead(ctx, result.data.notificationID, userId, namespace));
  });
};
