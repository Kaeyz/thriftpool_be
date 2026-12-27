import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket as ClientSocket } from "socket.io-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Socket } from "../index";

describe("Socket", () => {
  const clients: ClientSocket[] = [];
  let service: Socket | undefined;

  afterEach(async () => {
    for (const client of clients.splice(0)) client.disconnect();
    if (service) {
      await service.close();
      service = undefined;
    }
  });

  it("uses the existing HTTP server, app middleware, rooms, and per-instance presence", async () => {
    const httpServer = createServer((_req, res) => res.end("http works"));
    service = new Socket();
    const socket = service;
    const namespace = socket.registerNamespace("/notifications");
    namespace.use((connection, next) => {
      if (!connection.handshake.auth.user) return next(new Error("Unauthorized"));
      next();
    });
    namespace.on("connection", (connection) => {
      const { tenant, user } = connection.handshake.auth as { tenant: string; user: string };
      void connection.join(`tenant:${tenant}`);
      socket.trackConnection(connection, `${tenant}:${user}`);
    });
    socket.init(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const address = httpServer.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}`;

    expect(await (await fetch(url)).text()).toBe("http works");
    const open = (tenant: string, user: string) =>
      new Promise<ClientSocket>((resolve, reject) => {
        const client = connect(`${url}/notifications`, { auth: { tenant, user }, forceNew: true });
        clients.push(client);
        client.once("connect", () => resolve(client));
        client.once("connect_error", reject);
      });

    const first = await open("north", "user-1");
    const second = await open("north", "user-1");
    const other = await open("south", "user-1");
    expect(socket.isConnected("north:user-1")).toBe(true);
    expect(socket.isConnected("south:user-1")).toBe(true);
    expect(new Socket().isConnected("north:user-1")).toBe(false);
    expect(await socket.isRoomConnected("/notifications", "tenant:north")).toBe(true);
    expect(await socket.isRoomConnected("/notifications", "tenant:missing")).toBe(false);
    socket.registerNamespace("/other");
    expect(await socket.isRoomConnected("/other", "tenant:north")).toBe(false);

    const firstEvents = vi.fn();
    const secondEvents = vi.fn();
    const otherEvents = vi.fn();
    first.on("notifications", firstEvents);
    second.on("notifications", secondEvents);
    other.on("notifications", otherEvents);
    const emitType = socket.createEmitType<{ title: string }, [string]>({
      namespace: "/notifications",
      eventName: "notifications",
      eventEmit: ([user]) => `user:${user}`,
    });
    socket.emitEvent(emitType.create({ args: ["user-1"], body: { title: "Hello" } }), "tenant:north");
    const barrier = new Promise<void>((resolve) => other.once("barrier", resolve));
    socket.getIO("/notifications").emit("barrier");

    await barrier;
    await vi.waitFor(() => {
      expect(firstEvents).toHaveBeenCalledWith({ eventEmit: "user:user-1", body: { title: "Hello" } });
      expect(secondEvents).toHaveBeenCalledOnce();
    });
    expect(otherEvents).not.toHaveBeenCalled();

    socket.emitEvent(emitType.create({ args: ["all"], body: { title: "Everyone" } }));
    await vi.waitFor(() => expect(otherEvents).toHaveBeenCalledWith({ eventEmit: "user:all", body: { title: "Everyone" } }));

    first.disconnect();
    await vi.waitFor(() => expect(namespace.sockets.size).toBe(2));
    expect(socket.isConnected("north:user-1")).toBe(true);
    expect(await socket.isRoomConnected("/notifications", "tenant:north")).toBe(true);
    second.disconnect();
    await vi.waitFor(() => expect(socket.isConnected("north:user-1")).toBe(false));
    expect(await socket.isRoomConnected("/notifications", "tenant:north")).toBe(false);
    expect(socket.isConnected("south:user-1")).toBe(true);

    const rejected = connect(`${url}/notifications`, { forceNew: true, reconnection: false });
    clients.push(rejected);
    const error = await new Promise<Error>((resolve) => rejected.once("connect_error", resolve));
    expect(error.message).toBe("Unauthorized");

    const root = connect(url, { forceNew: true, reconnection: false });
    clients.push(root);
    const rootError = await new Promise<Error>((resolve) => root.once("connect_error", resolve));
    expect(rootError.message).toBe("Socket namespace / is not registered");
  });

  it("rejects invalid lifecycle and namespace operations", async () => {
    const socket = new Socket();
    expect(() => socket.registerNamespace("missing-slash")).toThrow("must start with /");
    socket.registerNamespace("/events");
    expect(() => socket.registerNamespace("/events")).toThrow("already registered");
    expect(() => socket.getIO("/unknown")).toThrow("not registered");
    await expect(socket.isRoomConnected("/unknown", "room")).rejects.toThrow("not registered");
    expect(() => socket.emitEvent({ namespace: "/unknown", eventName: "event", eventEmit: "key", body: null })).toThrow(
      "not registered"
    );
    await expect(socket.close()).rejects.toThrow("not running");

    socket.registerNamespace("/");
    const server = createServer();
    socket.init(server);
    service = socket;
    expect(() => socket.init(server)).toThrow("already been initialized");
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address() as AddressInfo;
    const client = connect(`http://127.0.0.1:${address.port}`, { forceNew: true });
    clients.push(client);
    await new Promise<void>((resolve, reject) => {
      client.once("connect", resolve);
      client.once("connect_error", reject);
    });
    await socket.close();
    service = undefined;
    expect(server.listening).toBe(false);
    await vi.waitFor(() => expect(client.connected).toBe(false));
    expect(() => socket.registerNamespace("/other")).toThrow("closed");
    expect(() => socket.getIO("/events")).toThrow("closed");
    expect(() => socket.init(server)).toThrow("already been initialized or closed");
  });
});
