import type { Server } from "node:http";
import { Socket } from "@packages/runtime/socket";
import { allowedOrigins } from "../http/config";
import { adminAppSocketHandler, webAppSocketHandler } from "./handlers";

export const socketService = new Socket({
  cors: { origin: allowedOrigins, credentials: true },
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    callback(null, !origin || allowedOrigins.includes(origin));
  },
});

export const setupSocket = (server: Server) => {
  webAppSocketHandler(socketService);
  adminAppSocketHandler(socketService);
  socketService.init(server);
};
