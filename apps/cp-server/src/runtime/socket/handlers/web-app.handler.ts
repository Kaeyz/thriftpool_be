import type { Socket } from "@packages/runtime/socket";
import { webAppConfig } from "../config/socket-context";
import { registerExampleEvents } from "./example.handler";
import { registerNotificationEvents } from "@/modules/notifications/async/notification.events";

export const webAppSocketHandler = (socket: Socket) => {
  const namespace = socket.registerNamespace("/web-app");
  namespace.use((connection, next) => {
    void webAppConfig(connection, next);
  });
  namespace.on("connection", (connection) => {
    registerExampleEvents(connection, "/web-app");
    registerNotificationEvents(connection, "web-app");
  });
  return namespace;
};
