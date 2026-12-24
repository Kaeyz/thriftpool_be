import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { Namespace, ServerOptions, Socket as SocketConnection } from "socket.io";

export type EmitPacket<Body = unknown> = {
  namespace: string;
  eventName: string;
  eventEmit: string;
  body: Body;
};

export type EmitType<Body, Args extends string[] = []> = {
  create: (data: { args: Args; body: Body }) => EmitPacket<Body>;
};

export class Socket {
  private readonly io: Server;
  private readonly namespaces = new Map<string, Namespace>();
  private readonly connections = new Map<string, Set<SocketConnection>>();
  private state: "new" | "attached" | "closed" = "new";

  constructor(options?: Partial<ServerOptions>) {
    this.io = new Server(options);
    this.io.of("/").use((_socket, next) => {
      if (!this.namespaces.has("/")) return next(new Error("Socket namespace / is not registered"));
      next();
    });
  }

  init(server: HttpServer): void {
    if (this.state !== "new") throw new Error("Socket server has already been initialized or closed");
    this.io.attach(server);
    this.state = "attached";
  }

  registerNamespace(name: string): Namespace {
    if (this.state === "closed") throw new Error("Socket server is closed");
    if (!name.startsWith("/")) throw new Error("Socket namespace must start with /");
    if (this.namespaces.has(name)) throw new Error(`Socket namespace ${name} is already registered`);

    const namespace = this.io.of(name);
    this.namespaces.set(name, namespace);
    return namespace;
  }

  getIO(name: string): Namespace {
    if (this.state === "closed") throw new Error("Socket server is closed");
    const namespace = this.namespaces.get(name);
    if (!namespace) throw new Error(`Socket namespace ${name} is not registered`);
    return namespace;
  }

  async isRoomConnected(namespace: string, room: string): Promise<boolean> {
    return (await this.getIO(namespace).in(room).fetchSockets()).length > 0;
  }

  getUserTarget(namespace: string, userId: string): { namespace: string; room: string } {
    return {
      namespace: namespace.startsWith("/") ? namespace : `/${namespace}`,
      room: `user:${userId}`,
    };
  }

  createEmitType<Body, Args extends string[] = []>(config: {
    namespace: string;
    eventName: string;
    eventEmit: (args: Args) => string;
  }): EmitType<Body, Args> {
    return {
      create: ({ args, body }) => ({
        namespace: config.namespace,
        eventName: config.eventName,
        eventEmit: config.eventEmit(args),
        body,
      }),
    };
  }

  emitEvent(packet: EmitPacket, room?: string): void {
    const namespace = this.getIO(packet.namespace);
    const target = room === undefined ? namespace : namespace.to(room);
    target.emit(packet.eventName, { eventEmit: packet.eventEmit, body: packet.body });
  }

  trackConnection(socket: SocketConnection, key: string): void {
    if (this.state !== "attached") throw new Error("Socket server is not running");
    if (!socket.connected) throw new Error("Cannot track a disconnected socket");
    const sockets = this.connections.get(key) ?? new Set<SocketConnection>();
    if (sockets.has(socket)) return;
    sockets.add(socket);
    this.connections.set(key, sockets);
    socket.once("disconnect", () => {
      sockets.delete(socket);
      if (sockets.size === 0) this.connections.delete(key);
    });
  }

  isConnected(key: string): boolean {
    return (this.connections.get(key)?.size ?? 0) > 0;
  }

  async close(): Promise<void> {
    if (this.state !== "attached") throw new Error("Socket server is not running");
    this.state = "closed";
    try {
      await this.io.close();
    } finally {
      this.connections.clear();
    }
  }
}
