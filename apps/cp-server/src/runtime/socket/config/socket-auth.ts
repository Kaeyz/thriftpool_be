import { AppError, StatusCodes } from "@packages/core/res-config";
import type { SocketConnection } from "@packages/runtime/socket";
import basicAuth from "express-basic-auth";
import { DB } from "@/config/db";
import { getKeys } from "@/config/keys";
import { authorizeAdmin } from "@/lib/ctx/auth";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { AuthUtils } from "@/modules/auth/common/auth.utils";
import { UserService } from "@/modules/users";

export const authenticateServer = (connection: SocketConnection) => {
  const { username, password } = connection.handshake.auth;
  if (typeof username !== "string" || typeof password !== "string") {
    throw new AppError(StatusCodes.UNAUTHENTICATED, "Username or Password is invalid");
  }

  const keys = getKeys();
  const validUsername = basicAuth.safeCompare(username, keys.serverUsername);
  const validPassword = basicAuth.safeCompare(password, keys.serverPassword);
  if (!validUsername || !validPassword) throw new AppError(StatusCodes.UNAUTHENTICATED, "Username or Password is invalid");
};

export const authenticateSocket = async (connection: SocketConnection) => {
  const { token } = connection.handshake.auth;
  if (typeof token !== "string" || !token) throw new AppError(StatusCodes.UNAUTHENTICATED, "Auth token is required");

  const { err, jwt_payload } = await AuthUtils.verifyUserToken(token);
  if (err || typeof jwt_payload?.id !== "string" || !jwt_payload.id) {
    throw new AppError(StatusCodes.UNAUTHENTICATED, "Auth token expired or invalid");
  }

  const ctx: Ctx = connection.data.ctx;
  await DB.connectDB();
  try {
    const { data: user } = await UserService.getUserById(ctx, jwt_payload.id);
    if (!user) throw new AppError(StatusCodes.UNAUTHENTICATED, "Session expired or invalid");
    if (user.isSuspended) throw new AppError(StatusCodes.UNAUTHENTICATED, "Account is suspended. Contact support");
    if (ctx.requestSource === "admin-app") await authorizeAdmin(user);
    connection.data.ctx = { ...ctx, loggedInUser: user };
  } finally {
    DB.disconnectDB();
  }
};
