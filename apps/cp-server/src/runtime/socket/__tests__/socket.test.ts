import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { sign } from "jsonwebtoken";
import { io as connect, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupSocket, socketService } from "../index";
import { DB } from "@/config/db";
import { NotificationService } from "@/modules/notifications";
import { NotificationRepo } from "@/modules/notifications/db/notification.repo";
import { UserService } from "@/modules/users";
import type { ISUser } from "@/modules/users/common/user.dto";

vi.mock("@/config/keys", () => ({
  getKeys: () => ({
    appEnv: "test",
    secretKey: "test-secret",
    serverUsername: "test-server",
    serverPassword: "test-password",
  }),
}));

vi.mock("@/config/db", () => ({
  DB: { connectDB: vi.fn(), disconnectDB: vi.fn() },
}));

vi.mock("@/modules/users", () => ({
  UserService: { getUserById: vi.fn() },
}));

const user = (id: string, userType: "admin" | "user", isSuspended = false): ISUser => ({
  id,
  userType,
  isSuspended,
  roles: [],
  email: { address: "test@example.com", isVerified: true },
  phoneNumber: { countryCode: "+234", number: "1234567890", isVerified: false },
  notificationPreference: { inApp: true, push: false, email: false },
  createdAt: 0,
});

const token = (id: string, expiresIn = 60) => sign({ id, emailAddress: "test@example.com" }, "test-secret", { expiresIn });

describe("application socket namespaces", () => {
  const server = createServer((_req, res) => res.end("http works"));
  const clients: ClientSocket[] = [];
  let url: string;

  const open = (namespace: string, auth: Record<string, unknown> = {}, origin?: string) => {
    const client = connect(`${url}${namespace}`, {
      auth: { username: "test-server", password: "test-password", ...auth },
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
      extraHeaders: origin ? { origin } : undefined,
    });
    clients.push(client);
    return client;
  };
  const connected = (client: ClientSocket) =>
    new Promise<void>((resolve, reject) => {
      client.once("connect", resolve);
      client.once("connect_error", reject);
    });
  const rejected = async (client: ClientSocket) => new Promise<Error>((resolve) => client.once("connect_error", resolve));

  beforeAll(async () => {
    setupSocket(server);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(UserService.getUserById).mockImplementation(async (_ctx, id) => ({
      data: id === "missing" ? null : user(id, id === "admin" ? "admin" : "user", id === "suspended"),
    }));
  });

  afterEach(async () => {
    for (const client of clients.splice(0)) client.disconnect();
    await vi.waitFor(() => {
      expect(socketService.getIO("/web-app").sockets.size).toBe(0);
      expect(socketService.getIO("/admin-app").sockets.size).toBe(0);
    });
  });

  afterAll(async () => {
    await socketService.close();
  });

  it("authenticates, joins namespace rooms, and isolates room broadcasts", async () => {
    const web = open("/web-app", { token: token("user") });
    const admin = open("/admin-app", { token: token("admin") });
    await Promise.all([connected(web), connected(admin)]);
    expect(await (await fetch(url)).text()).toBe("http works");
    expect(await socketService.getIO("/web-app").in("/web-app").fetchSockets()).toHaveLength(1);
    expect(await socketService.getIO("/admin-app").in("/admin-app").fetchSockets()).toHaveLength(1);
    expect(UserService.getUserById).toHaveBeenCalledWith({ requestSource: "web-app" }, "user");
    expect(UserService.getUserById).toHaveBeenCalledWith({ requestSource: "admin-app" }, "admin");
    expect(DB.disconnectDB).toHaveBeenCalledTimes(2);

    const webMessage = new Promise<unknown>((resolve) => web.once("test:announcement", resolve));
    const adminMessage = vi.fn();
    admin.on("test:announcement", adminMessage);
    socketService.emitEvent(
      { namespace: "/web-app", eventName: "test:announcement", eventEmit: "test:announcement", body: { text: "Hello" } },
      "/web-app"
    );
    expect(await webMessage).toEqual({ eventEmit: "test:announcement", body: { text: "Hello" } });
    const barrier = new Promise<void>((resolve) => admin.once("test:barrier", () => resolve()));
    socketService.getIO("/admin-app").emit("test:barrier");
    await barrier;
    expect(adminMessage).not.toHaveBeenCalled();
  });

  it("rejects invalid credentials, tokens, users, and non-admins", async () => {
    const attempts = [
      open("/web-app", { token: token("user"), password: "wrong" }),
      open("/web-app"),
      open("/web-app", { token: "invalid" }),
      open("/web-app", { token: token("user", -1) }),
      open("/web-app", { token: sign({ emailAddress: "test@example.com" }, "test-secret") }),
      open("/web-app", { token: token("missing") }),
      open("/web-app", { token: token("suspended") }),
      open("/admin-app", { token: token("user") }),
      open("/", { token: token("user") }),
    ];
    const errors = await Promise.all(attempts.map(rejected));
    expect(errors).toMatchObject([
      { message: "Username or Password is invalid", data: { errorCode: 401 } },
      { message: "Auth token is required", data: { errorCode: 401 } },
      { message: "Auth token expired or invalid", data: { errorCode: 401 } },
      { message: "Auth token expired or invalid", data: { errorCode: 401 } },
      { message: "Auth token expired or invalid", data: { errorCode: 401 } },
      { message: "Session expired or invalid", data: { errorCode: 401 } },
      { message: "Account is suspended. Contact support", data: { errorCode: 401 } },
      { message: "User must be an admin", data: { errorCode: 403 } },
      { message: "Socket namespace / is not registered" },
    ]);
    expect(DB.connectDB).toHaveBeenCalledTimes(3);
    expect(DB.disconnectDB).toHaveBeenCalledTimes(3);
  });

  it("checks websocket origins using the HTTP allowlist", async () => {
    const allowed = open("/web-app", { token: token("user") }, "http://localhost:3000");
    await connected(allowed);
    const blocked = open("/web-app", { token: token("user") }, "https://untrusted.example");
    expect((await rejected(blocked)).message).toBe("websocket error");
    expect(DB.connectDB).toHaveBeenCalledTimes(1);
  });

  it("keeps notification messages and updates scoped to the authenticated user", async () => {
    const recipient = open("/web-app", { token: token("user") });
    const other = open("/web-app", { token: token("admin") });
    await Promise.all([connected(recipient), connected(other)]);

    const notification = new Promise<unknown>((resolve) => recipient.once("notifications", resolve));
    const otherMessages = vi.fn();
    other.on("notifications", otherMessages);
    const doc = {
      id: "notification-id",
      user: "user",
      namespace: "web-app",
      type: "example",
      title: "Private",
      message: "Message",
      data: {},
      channels: { inApp: false, push: false, email: false },
      status: "pending",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      readAt: null,
    } as never;
    const getById = vi.spyOn(NotificationRepo, "getById").mockResolvedValueOnce(doc);
    try {
      await NotificationService.deliverNotification({ requestSource: "system" }, "notification-id");
      expect(await notification).toEqual({
        eventEmit: "notifications-user",
        body: expect.objectContaining({ title: "Private", deliveryChannels: { inApp: true, push: false } }),
      });
    } finally {
      getById.mockRestore();
    }
    const barrier = new Promise<void>((resolve) => other.once("test:barrier", () => resolve()));
    socketService.getIO("/web-app").to("user:admin").emit("test:barrier");
    await barrier;
    expect(otherMessages).not.toHaveBeenCalled();

    const markRead = vi.spyOn(NotificationService, "markRead").mockResolvedValue({ data: {} as never, message: "Read" });
    try {
      recipient.emit("notification:read", { notificationID: "507f191e810c19729de860eb" });
      await vi.waitFor(() =>
        expect(markRead).toHaveBeenCalledWith(
          expect.objectContaining({ requestSource: "web-app", loggedInUser: expect.objectContaining({ id: "user" }) }),
          "507f191e810c19729de860eb",
          "user",
          "web-app"
        )
      );
    } finally {
      markRead.mockRestore();
    }
  });

  it.each(["notification:success", "notification:read"])("reports invalid %s without accessing the database", async (event) => {
    const recipient = open("/web-app", { token: token("user") });
    await connected(recipient);
    vi.mocked(DB.connectDB).mockClear();
    const error = new Promise<unknown>((resolve) => recipient.once("notification:error", resolve));
    recipient.emit(event, {});
    expect(await error).toEqual({
      errorCode: 422,
      type: "Input Validation Error",
      message: "Invalid notification event",
      data: expect.anything(),
    });
    expect(DB.connectDB).not.toHaveBeenCalled();
  });

  it("reports unexpected socket errors in the AppError format without exposing details", async () => {
    const recipient = open("/web-app", { token: token("user") });
    await connected(recipient);
    const markRead = vi.spyOn(NotificationService, "markRead").mockRejectedValue(new Error("private failure"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const error = new Promise<unknown>((resolve) => recipient.once("notification:error", resolve));
      recipient.emit("notification:read", { notificationID: "507f191e810c19729de860eb" });
      expect(await error).toEqual({
        errorCode: 500,
        type: "Internal Server Error",
        message: "Notification update failed",
        data: null,
      });
    } finally {
      markRead.mockRestore();
      log.mockRestore();
    }
  });

  it("accepts a push delivery acknowledgement for the authenticated user", async () => {
    const recipient = open("/web-app", { token: token("user") });
    await connected(recipient);
    const markDelivered = vi
      .spyOn(NotificationService, "markDelivered")
      .mockResolvedValue({ data: {} as never, message: "Delivered" });
    try {
      recipient.emit("notification:success", { notificationId: "507f191e810c19729de860eb", channel: "push" });
      await vi.waitFor(() =>
        expect(markDelivered).toHaveBeenCalledWith(
          expect.objectContaining({ requestSource: "web-app", loggedInUser: expect.objectContaining({ id: "user" }) }),
          "507f191e810c19729de860eb",
          "user",
          "web-app",
          "push"
        )
      );
    } finally {
      markDelivered.mockRestore();
    }
  });

  it("reports database failures and rejects the connection", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(DB.connectDB).mockRejectedValueOnce(new Error("database unavailable"));
    try {
      expect(await rejected(open("/web-app", { token: token("user") }))).toMatchObject({
        message: "Socket authentication failed",
        data: { errorCode: 500, message: "Socket authentication failed" },
      });
      expect(log).toHaveBeenCalledWith(
        "Socket authentication failed:",
        expect.objectContaining({ message: "database unavailable" })
      );
      expect(DB.disconnectDB).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });
});
