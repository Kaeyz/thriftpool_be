import { Platform } from "@packages/core/enums";
import { EmailService } from "@packages/email";
import { discordService } from "./discord";
import { getKeys } from "@/config/keys";

const { resendApiKey, appEnv } = getKeys();

export const emailService = new EmailService<Platform.Community>(Platform.Community, {
  apiKey: resendApiKey,
  appEnv: appEnv,
  discordService,
});

export const adminEmailService = new EmailService<Platform.Admin>(Platform.Admin, {
  apiKey: resendApiKey,
  appEnv,
  discordService,
});
