import { AppError } from "@packages/core/res-config";
import { AppWorker } from "@packages/runtime/worker";
import { DB } from "@/config/db";
import { getKeys } from "@/config/keys";
import { NotificationService } from "@/modules/notifications";

const { appEnv, redisUrl } = getKeys();

export const appWorker = new AppWorker({
  name: `community-server-${appEnv}`,
  redisUrl,
  process: async (name) => {
    if (name !== "notifications") throw new Error(`Unknown worker event: ${name}`);
    await DB.connectDB();
    try {
      return await NotificationService.processPending({ requestSource: "system" });
    } catch (error) {
      if (error instanceof AppError) throw new Error(error.message, { cause: error });
      throw error;
    } finally {
      DB.disconnectDB();
    }
  },
});

export const setupWorker = async () => {
  await appWorker.init();
  try {
    await appWorker.schedule("notifications", 5_000);
  } catch (error) {
    try {
      await appWorker.close();
    } catch (closeError) {
      throw new AggregateError([error, closeError], "Worker scheduling and cleanup failed");
    }
    throw error;
  }
};
