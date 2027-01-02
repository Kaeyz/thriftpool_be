import { Platform } from "@packages/core/enums";
import AdminNotificationEmail from "../templates/admin/notification";
import NotificationEmail from "../templates/cp/notification";
import { adminAuthEmailConfig, authEmailConfig } from "./auth";
import { communityEmailConfig } from "./community";
import { userEmailConfig } from "./user";

const notificationEmailConfig = {
  notification: {
    subject: "Thriftpool notification",
    component: NotificationEmail,
  },
};

const cpEmailConfig = {
  ...authEmailConfig,
  ...userEmailConfig,
  ...communityEmailConfig,
  ...notificationEmailConfig,
};

const adminEmailConfig = {
  ...adminAuthEmailConfig,
  notification: {
    subject: "Thriftpool admin notification",
    component: AdminNotificationEmail,
  },
};

export const emailConfigs = {
  [Platform.Admin]: adminEmailConfig,
  [Platform.Community]: cpEmailConfig,
};
