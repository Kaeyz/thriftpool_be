import { FieldSchemas } from "@packages/core/field-schema";
import { LimitInputSchema, PageInputSchema } from "@packages/core/zod-schemas";
import * as z from "zod";

export const NotificationNamespaceSchema = z.enum(["web-app", "admin-app"]);
export const NotificationStatusSchema = z.enum(["pending", "sending", "sent", "delivered", "read", "skipped"]);
export const NotificationSocketChannelSchema = z.enum(["inApp", "push"]);

export const NotificationSchema = z.object({
  id: z.string(),
  user: z.string(),
  namespace: NotificationNamespaceSchema,
  type: z.string().min(1),
  title: z.string().min(1),
  message: z.string().min(1),
  data: z.record(z.string(), z.unknown()),
  channels: z.object({ inApp: z.boolean(), push: z.boolean(), email: z.boolean() }),
  status: NotificationStatusSchema,
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
});

export const CreateNotificationSchema = NotificationSchema.pick({
  namespace: true,
  type: true,
  title: true,
  message: true,
  data: true,
}).extend({
  userId: FieldSchemas.dbIdSchema("userId"),
});

export const NotificationsQuerySchema = z.object({
  userId: FieldSchemas.dbIdSchema("userId"),
  namespace: NotificationNamespaceSchema,
  page: PageInputSchema,
  limit: LimitInputSchema,
});
export const MyNotificationsQuerySchema = NotificationsQuerySchema.pick({ page: true, limit: true });
export const NotificationsQueryResponseSchema = z.object({
  data: z.array(NotificationSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});
export const NotificationSuccessEventSchema = z.object({
  notificationId: FieldSchemas.dbIdSchema("notificationId"),
  channel: NotificationSocketChannelSchema,
});
export const NotificationReadEventSchema = z.object({
  notificationID: FieldSchemas.dbIdSchema("notificationID"),
});
export const NotificationJobSchema = z.object({
  notificationId: FieldSchemas.dbIdSchema("notificationId"),
});
