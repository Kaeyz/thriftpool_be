import { AppError } from "@packages/core/res-config";
import { AppWorker } from "@packages/runtime/worker";
import type { events } from "./worker.events";
import { DB } from "@/config/db";
import { getKeys } from "@/config/keys";

const { appEnv, redisUrl } = getKeys();

export const appWorker = new AppWorker<typeof events>({
  name: `cp-server-${appEnv}`,
  redisUrl,
  run: async (handler) => {
    await DB.connectDB();
    try {
      return await handler();
    } catch (error) {
      if (error instanceof AppError) throw new Error(error.message, { cause: error });
      throw error;
    } finally {
      DB.disconnectDB();
    }
  },
});
