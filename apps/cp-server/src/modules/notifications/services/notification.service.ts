import { randomUUID } from "node:crypto";
import { AppError, StatusCodes } from "@packages/core/res-config";
import type {
  CreateNotification,
  GetNotificationsQuery,
  NotificationNamespace,
  NotificationSocketChannel,
} from "../common/notification.dto";
import { NotificationUtils } from "../common/notification.utils";
import { NotificationRepo } from "../db/notification.repo";
import type { NotificationDoc } from "../db/notification.types";
import { CreateNotificationSchema } from "../zod/notification.zod";
import { getKeys } from "@/config/keys";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { adminEmailService, emailService } from "@/lib/helpers/email";
import { UserService } from "@/modules/users";
import { socketService } from "@/runtime/socket";

const RETRY_DELAY = 60_000;
const LEASE_DURATION = 120_000;

export class NotificationService {
  static async createNotification(ctx: Ctx, input: CreateNotification) {
    const data = CreateNotificationSchema.parse(input);
    const { data: user } = await UserService.getUserById(ctx, data.userId);
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, "Notification recipient not found");
    if (data.namespace === "admin-app" && user.userType !== "admin") {
      throw new AppError(StatusCodes.BAD_REQUEST, "Notification recipient is not an admin");
    }

    const notification = await NotificationRepo.create(ctx, data);
    return { data: NotificationUtils.sanitize(notification), message: "Notification created" };
  }

  static async getUserNotifications(ctx: Ctx, query: GetNotificationsQuery) {
    const data = await NotificationRepo.getAll(ctx, query);
    return { data, message: "Notifications retrieved" };
  }

  static async markDelivered(
    ctx: Ctx,
    id: string,
    userId: string,
    namespace: NotificationNamespace,
    channel: NotificationSocketChannel
  ) {
    const notification = await NotificationRepo.markDelivered(ctx, id, userId, namespace, channel);
    if (!notification) throw new AppError(StatusCodes.NOT_FOUND, "Notification not found");
    return { data: NotificationUtils.sanitize(notification), message: "Notification delivered" };
  }

  static async markRead(ctx: Ctx, id: string, userId: string, namespace: NotificationNamespace) {
    const notification =
      (await NotificationRepo.markRead(ctx, id, userId, namespace)) ??
      (await NotificationRepo.getOwned(ctx, id, userId, namespace));
    if (!notification) throw new AppError(StatusCodes.NOT_FOUND, "Notification not found");
    return { data: NotificationUtils.sanitize(notification), message: "Notification read" };
  }

  static async processPending(ctx: Ctx) {
    let count = 0;
    while (count < 50) {
      const now = new Date();
      const leaseId = randomUUID();
      const notification = await NotificationRepo.claimNext(ctx, leaseId, now, new Date(now.getTime() + LEASE_DURATION));
      if (!notification) break;
      try {
        await NotificationService.processNotification(ctx, notification, leaseId);
      } catch (error) {
        let released: NotificationDoc | null;
        try {
          released = await NotificationRepo.retry(ctx, notification.id, leaseId, new Date(Date.now() + RETRY_DELAY));
        } catch (retryError) {
          throw new AggregateError([error, retryError], "Notification delivery and retry scheduling failed");
        }
        if (!released) throw new AggregateError([error], "Notification delivery failed and its lease could not be released");
        throw error;
      }
      count++;
    }
    return { data: count, message: "Pending notifications processed" };
  }

  private static async processNotification(ctx: Ctx, notification: NotificationDoc, leaseId: string): Promise<void> {
    const { data: user } = await UserService.getUserById(ctx, String(notification.user));
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, "Notification recipient not found");

    if (!["pending", "sending"].includes(notification.status)) {
      if (!(await NotificationRepo.finishDelivery(ctx, notification.id, leaseId))) {
        throw new Error("Notification delivery lease expired");
      }
      return;
    }

    const namespace = `/${notification.namespace}`;
    const room = `user:${user.id}`;
    const online = (await socketService.getIO(namespace).in(room).fetchSockets()).length > 0;
    if (online) {
      const deliveryChannels = { inApp: user.notificationPreference.inApp, push: user.notificationPreference.push };
      if (deliveryChannels.inApp || deliveryChannels.push) {
        socketService.emitEvent(
          {
            namespace,
            eventName: "notifications",
            eventEmit: `notifications-${user.id}`,
            body: { ...NotificationUtils.sanitize(notification), deliveryChannels },
          },
          room
        );
      }
      if (
        !(await NotificationRepo.finishDelivery(ctx, notification.id, leaseId, !deliveryChannels.inApp && !deliveryChannels.push))
      ) {
        throw new Error("Notification delivery lease expired");
      }
      return;
    }

    if (!user.notificationPreference.email) {
      if (!(await NotificationRepo.finishDelivery(ctx, notification.id, leaseId, true))) {
        throw new Error("Notification delivery lease expired");
      }
      return;
    }
    const claimed = await NotificationRepo.startEmail(ctx, notification.id, leaseId);
    if (!claimed) {
      if (!(await NotificationRepo.finishDelivery(ctx, notification.id, leaseId))) {
        throw new Error("Notification delivery lease expired");
      }
      return;
    }
    const email = {
      title: notification.title,
      message: notification.message,
      ...(notification.namespace === "web-app" ? { platformUrl: getKeys().webAppUrl } : {}),
    };
    const result =
      notification.namespace === "admin-app"
        ? await adminEmailService.send("notification", user.email.address, email)
        : await emailService.send("notification", user.email.address, email);
    if (result.status === "failed")
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Notification email failed", result.data);
    if (!(await NotificationRepo.finishEmail(ctx, notification.id, leaseId)))
      throw new Error("Notification delivery lease expired");
  }
}
