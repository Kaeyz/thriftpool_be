import type { SocketConnection } from "@packages/runtime/socket";

export const registerExampleEvents = (connection: SocketConnection, namespace: string) => {
  connection.on("example:ping", () => {
    connection.emit("example:pong", { eventEmit: "example:pong", body: { namespace } });
  });
};
