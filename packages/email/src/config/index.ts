import { Platform } from "@packages/core/enums";
import NotificationEmail from "../templates/cp/notification";
import { authEmailConfig } from "./auth";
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
  ...authEmailConfig,
  ...notificationEmailConfig,
};

export const emailConfigs = {
  [Platform.Admin]: adminEmailConfig,
  [Platform.Community]: cpEmailConfig,
};
