import type { NotificationDoc } from "../db/notification.types";
import type { Notification } from "./notification.dto";

export class NotificationUtils {
  static sanitize(doc: NotificationDoc): Notification {
    return {
      id: doc.id,
      user: String(doc.user),
      namespace: doc.namespace,
      type: doc.type,
      title: doc.title,
      message: doc.message,
      data: doc.data,
      channels: { inApp: doc.channels.inApp, push: doc.channels.push, email: doc.channels.email },
      status: doc.status,
      createdAt: doc.createdAt.toISOString(),
      readAt: doc.readAt?.toISOString() ?? null,
    };
  }
}
