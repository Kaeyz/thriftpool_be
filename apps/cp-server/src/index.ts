/* eslint-disable no-console */
import { createServer } from "node:http";
import util from "util";
import { DB } from "./config/db";
import { App } from "./runtime/http/app";
import { setupSocket, socketService } from "./runtime/socket";
import { appWorker, setupWorker } from "./runtime/worker";

if (process.env.APP_ENV === "test") {
  util.inspect.defaultOptions = {
    depth: null,
    colors: true,
    maxArrayLength: null,
  };
}

void (async () => {
  const port = process.env.PORT;

  const app = await App.boot();
  const liveServer = createServer(app);
  setupSocket(liveServer);
  await setupWorker();
  liveServer.listen(port, () => console.log(`server started at http://localhost:${port}`));

  let shuttingDown = false;
  const graceFullExit = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("SIGTERM signal received.");
    console.log("Closing http server.");

    void (async () => {
      const errors: unknown[] = [];
      for (const close of [() => appWorker.close(), () => socketService.close(), () => DB.shutdown()]) {
        try {
          await close();
        } catch (error) {
          errors.push(error);
        }
      }
      if (errors.length) throw new AggregateError(errors, "Server shutdown failed");
      console.log(" Alright! Bye!");
    })().catch((error: unknown) => {
      console.error("Shutdown failed:", error);
      process.exitCode = 1;
    });
  };

  process.on("SIGTERM", graceFullExit);
  process.on("SIGINT", graceFullExit);
})();
