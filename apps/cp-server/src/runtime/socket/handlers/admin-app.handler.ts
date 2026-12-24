import type { Socket } from "@packages/runtime/socket";
import { adminAppConfig } from "../config/socket-context";
import { registerNotificationEvents } from "@/modules/notifications/async/notification.events";

export const adminAppSocketHandler = (socket: Socket) => {
  const namespace = socket.registerNamespace("/admin-app");
  namespace.use((connection, next) => {
    void adminAppConfig(connection, next);
  });
  namespace.on("connection", (connection) => {
    registerNotificationEvents(connection, "admin-app");
  });
  return namespace;
};
