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

  static claimNext(ctx: Ctx, leaseId: string, now: Date, leaseUntil: Date): Promise<NotificationDoc | null> {
    return NotificationModel.findOneAndUpdate(
      {
        "delivery.phase": { $in: ["inApp", "email"] },
        "delivery.nextAttemptAt": { $lte: now },
        $or: [{ "delivery.leaseUntil": null }, { "delivery.leaseUntil": { $lte: now } }],
      },
      { $set: { "delivery.leaseId": leaseId, "delivery.leaseUntil": leaseUntil } },
      { new: true, sort: { "delivery.nextAttemptAt": 1 }, session: ctx.session }
    );
  }

  static startEmail(ctx: Ctx, id: string, leaseId: string): Promise<NotificationDoc | null> {
    return NotificationModel.findOneAndUpdate(
      { _id: id, "delivery.leaseId": leaseId, status: { $in: ["pending", "sending"] } },
      { $set: { status: "sending" } },
      { new: true, session: ctx.session }
    );
  }

  static async finishEmail(ctx: Ctx, id: string, leaseId: string): Promise<NotificationDoc | null> {
    const filter = { _id: id, "delivery.leaseId": leaseId };
    const update = { "delivery.phase": "done", "delivery.leaseId": null, "delivery.leaseUntil": null, "channels.email": true };
    const result = await NotificationModel.findOneAndUpdate(
      { ...filter, status: "sending" },
      { $set: { ...update, status: "sent" } },
      { new: true, session: ctx.session }
    );
    if (result) return result;
    return NotificationModel.findOneAndUpdate(filter, { $set: update }, { new: true, session: ctx.session });
  }

  static async finishDelivery(ctx: Ctx, id: string, leaseId: string, skipped = false): Promise<NotificationDoc | null> {
    const filter = { _id: id, "delivery.leaseId": leaseId };
    const update = { "delivery.phase": "done", "delivery.leaseId": null, "delivery.leaseUntil": null };
    const result = await NotificationModel.findOneAndUpdate(
      { ...filter, status: skipped ? { $in: ["pending", "sending"] } : "sending" },
      { $set: { ...update, status: skipped ? "skipped" : "pending" } },
      { new: true, session: ctx.session }
    );
    if (result) return result;
    return NotificationModel.findOneAndUpdate(filter, { $set: update }, { new: true, session: ctx.session });
  }

  static async retry(ctx: Ctx, id: string, leaseId: string, nextAttemptAt: Date): Promise<NotificationDoc | null> {
    const filter = { _id: id, "delivery.leaseId": leaseId };
    const update = { "delivery.nextAttemptAt": nextAttemptAt, "delivery.leaseId": null, "delivery.leaseUntil": null };
    const result = await NotificationModel.findOneAndUpdate(
      { ...filter, status: "sending" },
      { $set: { ...update, status: "pending" } },
      { new: true, session: ctx.session }
    );
    if (result) return result;
    return NotificationModel.findOneAndUpdate(filter, { $set: update }, { new: true, session: ctx.session });
  }
}
