import type { NotificationJob } from "../common/notification.dto";
import { NotificationService } from "../services/notification.service";
import { NotificationJobSchema } from "../zod/notification.zod";

export const notificationJobs = {
  deliverNotification: async (job: NotificationJob) => {
    const { notificationId } = NotificationJobSchema.parse(job);
    return NotificationService.deliverNotification({ requestSource: "system" }, notificationId);
  },
  checkNotification: async (job: NotificationJob) => {
    const { notificationId } = NotificationJobSchema.parse(job);
    return NotificationService.checkNotification({ requestSource: "system" }, notificationId);
  },
};
