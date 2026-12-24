import { AppError, StatusCodes } from "@packages/core/res-config";
import { emitNotification } from "../async/notification.emit";
import type {
  CreateNotification,
  GetNotificationsQuery,
  NotificationNamespace,
  NotificationSocketChannel,
} from "../common/notification.dto";
import * as resp from "../common/notification.res";
import { NotificationUtils } from "../common/notification.utils";
import { NotificationRepo } from "../db/notification.repo";
import { CreateNotificationSchema } from "../zod/notification.zod";
import { getKeys } from "@/config/keys";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { adminEmailService, emailService } from "@/lib/helpers/email";
import { UserService } from "@/modules/users";
import { appWorker } from "@/runtime/worker/client";

const EMAIL_FALLBACK_DELAY = 10_000;

export class NotificationService {
  static async createNotification(ctx: Ctx, input: CreateNotification) {
    const data = CreateNotificationSchema.parse(input);
    const { data: user } = await UserService.getUserById(ctx, data.userId);
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_RECIPIENT_NOT_FOUND);
    if (data.namespace === "admin-app" && user.userType !== "admin") {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.NOTIFICATION_RECIPIENT_NOT_ADMIN);
    }

    const notification = await NotificationRepo.create(ctx, data);
    const job = { notificationId: notification.id };
    await appWorker.addQueue("checkNotification", job, { delay: EMAIL_FALLBACK_DELAY });
    await appWorker.addQueue("deliverNotification", job);
    return { data: NotificationUtils.sanitize(notification), message: resp.NOTIFICATION_CREATED };
  }

  static async getUserNotifications(ctx: Ctx, query: GetNotificationsQuery) {
    const data = await NotificationRepo.getAll(ctx, query);
    return { data, message: resp.NOTIFICATIONS_RETRIEVED };
  }

  static async markDelivered(
    ctx: Ctx,
    id: string,
    userId: string,
    namespace: NotificationNamespace,
    channel: NotificationSocketChannel
  ) {
    const notification = await NotificationRepo.markDelivered(ctx, id, userId, namespace, channel);
    if (!notification) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_NOT_FOUND);
    return { data: NotificationUtils.sanitize(notification), message: resp.NOTIFICATION_DELIVERED };
  }

  static async markRead(ctx: Ctx, id: string, userId: string, namespace: NotificationNamespace) {
    const notification =
      (await NotificationRepo.markRead(ctx, id, userId, namespace)) ??
      (await NotificationRepo.getOwned(ctx, id, userId, namespace));
    if (!notification) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_NOT_FOUND);
    return { data: NotificationUtils.sanitize(notification), message: resp.NOTIFICATION_READ };
  }

  static async deliverNotification(ctx: Ctx, id: string) {
    const notification = await NotificationRepo.getById(ctx, id);
    if (!notification) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_NOT_FOUND);
    if (notification.status !== "pending") return { data: null, message: resp.NOTIFICATION_ALREADY_PROCESSED };
    const { data: user } = await UserService.getUserById(ctx, String(notification.user));
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_RECIPIENT_NOT_FOUND);

    const deliveryChannels = { inApp: user.notificationPreference.inApp, push: user.notificationPreference.push };
    await emitNotification(NotificationUtils.sanitize(notification), user.id, deliveryChannels);
    return { data: null, message: resp.NOTIFICATION_DELIVERY_ATTEMPTED };
  }

  static async checkNotification(ctx: Ctx, id: string) {
    const notification = await NotificationRepo.getById(ctx, id);
    if (!notification) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_NOT_FOUND);
    const isPending = notification.status === "pending";
    if (!isPending) return { data: null, message: resp.NOTIFICATION_ALREADY_PROCESSED };
    const { data: user } = await UserService.getUserById(ctx, String(notification.user), {});
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.NOTIFICATION_RECIPIENT_NOT_FOUND);
    if (!user.notificationPreference.email) return { data: null, message: resp.NOTIFICATION_EMAIL_DISABLED };
    if (!user.email?.address) throw new AppError(StatusCodes.BAD_REQUEST, resp.NOTIFICATION_EMAIL_UNAVAILABLE);
    const claimedNotification = await NotificationRepo.claimEmail(ctx, id);
    if (!claimedNotification) return { data: null, message: resp.NOTIFICATION_ALREADY_PROCESSED };
    const email = {
      title: notification.title,
      message: notification.message,
      ...(notification.namespace === "web-app" ? { platformUrl: getKeys().webAppUrl } : {}),
    };
    const result =
      notification.namespace === "admin-app"
        ? await adminEmailService.send("notification", user.email.address, email)
        : await emailService.send("notification", user.email.address, email);
    if (result.status === "failed") {
      const resetNotification = await NotificationRepo.finishEmail(ctx, id, false);
      if (!resetNotification) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, resp.NOTIFICATION_RESET_FAILED, result.data);
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, resp.NOTIFICATION_EMAIL_FAILED, result.data);
    }
    const sentNotification = await NotificationRepo.finishEmail(ctx, id, true);
    if (!sentNotification) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, resp.NOTIFICATION_MARK_SENT_FAILED);
    return { data: null, message: resp.NOTIFICATION_EMAIL_SENT };
  }
}
