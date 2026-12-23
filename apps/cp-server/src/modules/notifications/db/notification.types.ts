import type { HydratedDocument, Types } from "mongoose";
import type { NotificationNamespace, NotificationStatus } from "../common/notification.dto";

export type INotification = {
  user: Types.ObjectId | string;
  namespace: NotificationNamespace;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown>;
  channels: { inApp: boolean; push: boolean; email: boolean };
  status: NotificationStatus;
  createdAt: Date;
  readAt: Date | null;
  delivery: {
    phase: "inApp" | "email" | "done";
    nextAttemptAt: Date;
    leaseId: string | null;
    leaseUntil: Date | null;
  };
};

export type NotificationDoc = HydratedDocument<INotification>;
