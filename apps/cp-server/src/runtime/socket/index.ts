import type { Server } from "node:http";
import { adminAppSocketHandler, webAppSocketHandler } from "./handlers";
import { socketService } from "./socket";

export { socketService };

export const setupSocket = (server: Server) => {
  webAppSocketHandler(socketService);
  adminAppSocketHandler(socketService);
  socketService.init(server);
};
