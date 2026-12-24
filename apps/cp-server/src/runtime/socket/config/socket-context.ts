import { AppError, StatusCodes } from "@packages/core/res-config";
import type { SocketConnection } from "@packages/runtime/socket";
import { socketService } from "../socket";
import { authenticateServer, authenticateSocket } from "./socket-auth";
import type { Ctx } from "@/lib/ctx/ctx.types";

const socketConfig = (app: "web-app" | "admin-app") => async (connection: SocketConnection, next: (err?: Error) => void) => {
  try {
    authenticateServer(connection);
    connection.data.ctx = { requestSource: app };
    await authenticateSocket(connection);
    const ctx: Ctx = connection.data.ctx;
    if (!ctx.loggedInUser) throw new AppError(StatusCodes.UNAUTHENTICATED);
    const { namespace, room } = socketService.getUserTarget(app, ctx.loggedInUser.id);
    await connection.join(namespace);
    await connection.join(room);
    next();
  } catch (error) {
    if (!(error instanceof AppError)) {
      // eslint-disable-next-line no-console
      console.error("Socket authentication failed:", error);
    }
    const response =
      error instanceof AppError ? error : new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Socket authentication failed");
    next(Object.assign(new Error(response.message), { data: response }));
  }
};

export const webAppConfig = socketConfig("web-app");
export const adminAppConfig = socketConfig("admin-app");
