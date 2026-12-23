import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import { NotificationsQueryResponseSchema } from "../zod/notification.zod";

export const NotificationSchemas = {
  Notifications: z.toJSONSchema(HttpResponseSchema(NotificationsQueryResponseSchema)),
};
