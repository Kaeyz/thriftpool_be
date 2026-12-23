import { addVirtualId } from "@packages/core/database";
import type { Model } from "mongoose";
import { Schema, model, models } from "mongoose";
import { NotificationNamespaceSchema, NotificationStatusSchema } from "../zod/notification.zod";
import type { INotification } from "./notification.types";
import { NOTIFICATIONS, USERS } from "@/lib/definitions";

const NotificationSchema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: USERS, required: true },
    namespace: { type: String, enum: NotificationNamespaceSchema.options, required: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    channels: {
      inApp: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
      email: { type: Boolean, default: false },
    },
    status: { type: String, enum: NotificationStatusSchema.options, default: "pending" },
    readAt: { type: Date, default: null },
    delivery: {
      phase: { type: String, enum: ["inApp", "email", "done"], default: "inApp" },
      nextAttemptAt: { type: Date, default: Date.now },
      leaseId: { type: String, default: null },
      leaseUntil: { type: Date, default: null },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, minimize: false }
);

addVirtualId(NotificationSchema);
NotificationSchema.index({ user: 1, namespace: 1, createdAt: -1 });
NotificationSchema.index({ "delivery.phase": 1, "delivery.nextAttemptAt": 1, "delivery.leaseUntil": 1 });

export const NotificationModel: Model<INotification> =
  models[NOTIFICATIONS] || model<INotification>(NOTIFICATIONS, NotificationSchema);
