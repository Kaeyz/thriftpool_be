import type { Socket } from "@packages/runtime/socket";
import { webAppConfig } from "../config/socket-context";
import { registerNotificationEvents } from "@/modules/notifications/async/notification.events";

export const webAppSocketHandler = (socket: Socket) => {
  const namespace = socket.registerNamespace("/web-app");
  namespace.use((connection, next) => {
    void webAppConfig(connection, next);
  });
  namespace.on("connection", (connection) => {
    registerNotificationEvents(connection, "web-app");
  });
  return namespace;
};
