import type { z } from "zod";
import type {
  CreateNotificationSchema,
  NotificationNamespaceSchema,
  NotificationSchema,
  NotificationSocketChannelSchema,
  NotificationsQuerySchema,
  NotificationStatusSchema,
} from "../zod/notification.zod";

export type Notification = z.infer<typeof NotificationSchema>;
export type CreateNotification = z.infer<typeof CreateNotificationSchema>;
export type NotificationNamespace = z.infer<typeof NotificationNamespaceSchema>;
export type NotificationStatus = z.infer<typeof NotificationStatusSchema>;
export type NotificationSocketChannel = z.infer<typeof NotificationSocketChannelSchema>;
export type GetNotificationsQuery = z.infer<typeof NotificationsQuerySchema>;
