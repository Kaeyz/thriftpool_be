import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination } from "@packages/core/db-query";
import type {
  CreateNotification,
  GetNotificationsQuery,
  Notification,
  NotificationNamespace,
  NotificationSocketChannel,
} from "../common/notification.dto";
import { NotificationSchema } from "../zod/notification.zod";
import { NotificationModel } from "./notification.model";
import type { NotificationDoc } from "./notification.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class NotificationRepo {
  static async create(ctx: Ctx, input: CreateNotification): Promise<NotificationDoc> {
    const { userId, ...data } = input;
    return new NotificationModel({ ...data, user: userId }).save({ session: ctx.session });
  }

  static getOwned(ctx: Ctx, id: string, userId: string, namespace: NotificationNamespace): Promise<NotificationDoc | null> {
    return NotificationModel.findOne({ _id: id, user: userId, namespace }, null, { session: ctx.session });
  }

  static getById(ctx: Ctx, id: string): Promise<NotificationDoc | null> {
    return NotificationModel.findById(id, null, { session: ctx.session });
  }

  static async getAll(ctx: Ctx, query: GetNotificationsQuery) {
    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const filter = { user: query.userId, namespace: query.namespace };
    const [data, count] = await Promise.all([
      NotificationModel.find<Notification>(filter, null, { session: ctx.session })
        .select(parseSelectFromSchema(NotificationSchema))
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      NotificationModel.countDocuments(filter, { session: ctx.session }),
    ]);
    return { data, count, page, limit };
  }

  static async markDelivered(
    ctx: Ctx,
    id: string,
    userId: string,
    namespace: NotificationNamespace,
    channel: NotificationSocketChannel
  ): Promise<NotificationDoc | null> {
    const filter = { _id: id, user: userId, namespace };
    const updated = await NotificationModel.findOneAndUpdate(
      { ...filter, status: { $ne: "read" } },
      { $set: { status: "delivered", [`channels.${channel}`]: true } },
      { new: true, session: ctx.session }
    );
    if (updated) return updated;
    return NotificationModel.findOneAndUpdate(
      { ...filter, status: "read" },
      { $set: { [`channels.${channel}`]: true } },
      { new: true, session: ctx.session }
    );
  }

  static markRead(ctx: Ctx, id: string, userId: string, namespace: NotificationNamespace): Promise<NotificationDoc | null> {
    return NotificationModel.findOneAndUpdate(
      { _id: id, user: userId, namespace, status: { $ne: "read" } },
      { $set: { status: "read", readAt: new Date() } },
      { new: true, session: ctx.session }
    );
  }

  static claimEmail(ctx: Ctx, id: string): Promise<NotificationDoc | null> {
    return NotificationModel.findOneAndUpdate(
      { _id: id, status: "pending" },
      { $set: { status: "sending" } },
      { new: true, session: ctx.session }
    );
  }

  static async finishEmail(ctx: Ctx, id: string, sent: boolean): Promise<NotificationDoc | null> {
    const result = await NotificationModel.findOneAndUpdate(
      { _id: id, status: "sending" },
      { $set: sent ? { status: "sent", "channels.email": true } : { status: "pending" } },
      { new: true, session: ctx.session }
    );
    if (result) return result;
    if (sent) {
      return NotificationModel.findOneAndUpdate(
        { _id: id, status: { $in: ["delivered", "read"] } },
        { $set: { "channels.email": true } },
        { new: true, session: ctx.session }
      );
    }
    return NotificationRepo.getById(ctx, id);
  }
}
