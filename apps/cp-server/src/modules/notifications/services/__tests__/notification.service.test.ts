import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationModel } from "../../db/notification.model";
import { NotificationRepo } from "../../db/notification.repo";
import { NotificationService } from "../notification.service";
import { adminEmailService, emailService } from "@/lib/helpers/email";
import { UserService } from "@/modules/users";
import type { ISUser } from "@/modules/users/common/user.dto";
import { socketService } from "@/runtime/socket/socket";
import { appWorker } from "@/runtime/worker/client";

const socketMocks = vi.hoisted(() => ({ isRoomConnected: vi.fn(), emitEvent: vi.fn() }));
vi.mock("../../db/notification.repo", () => ({
  NotificationRepo: {
    create: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    getOwned: vi.fn(),
    markDelivered: vi.fn(),
    markRead: vi.fn(),
    claimEmail: vi.fn(),
    finishEmail: vi.fn(),
  },
}));
vi.mock("@/config/keys", () => ({
  getKeys: () => ({ webAppUrl: "https://cp.example", adminAppUrl: "https://admin.example" }),
}));
vi.mock("@/modules/users", () => ({ UserService: { getUserById: vi.fn() } }));
vi.mock("@/runtime/socket/socket", () => ({
  socketService: {
    getUserTarget: (namespace: string, userId: string) => ({ namespace: `/${namespace}`, room: `user:${userId}` }),
    isRoomConnected: socketMocks.isRoomConnected,
    emitEvent: socketMocks.emitEvent,
  },
}));
vi.mock("@/runtime/worker/client", () => ({
  appWorker: { addQueue: vi.fn() },
}));
vi.mock("@/lib/helpers/email", () => ({
  emailService: { send: vi.fn() },
  adminEmailService: { send: vi.fn() },
}));

const userId = new Types.ObjectId().toString();
const ctx = { requestSource: "system" } as const;
const user: ISUser = {
  id: userId,
  email: { address: "test@example.com", isVerified: true },
  phoneNumber: { countryCode: "+234", number: "1234567890", isVerified: false },
  userType: "user",
  isSuspended: false,
  roles: [],
  notificationPreference: { inApp: true, push: false, email: true },
  createdAt: 0,
};
const input = { userId, namespace: "web-app", type: "example", title: "Title", message: "Message", data: {} } as const;
const mailError = { name: "internal_server_error", message: "mail unavailable", statusCode: 500 } as const;
const notification = () => new NotificationModel({ ...input, user: userId, createdAt: new Date("2026-01-01T00:00:00.000Z") });

describe("NotificationService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(UserService.getUserById).mockResolvedValue({ data: user });
    socketMocks.isRoomConnected.mockResolvedValue(false);
  });

  it("persists and queues an immediate delivery and a delayed email check", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.create).mockResolvedValue(doc);
    const result = await NotificationService.createNotification(ctx, input);
    expect(NotificationRepo.create).toHaveBeenCalledWith(ctx, input);
    expect(result.data).toMatchObject({ user: userId, namespace: "web-app", title: "Title" });
    expect(appWorker.addQueue).toHaveBeenNthCalledWith(1, "checkNotification", { notificationId: doc.id }, { delay: 10_000 });
    expect(appWorker.addQueue).toHaveBeenNthCalledWith(2, "deliverNotification", { notificationId: doc.id });
    expect(socketService.emitEvent).not.toHaveBeenCalled();
  });

  it("surfaces queueing failures", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.create).mockResolvedValue(doc);
    vi.mocked(appWorker.addQueue).mockRejectedValue(new Error("queue unavailable"));
    await expect(NotificationService.createNotification(ctx, input)).rejects.toThrow("queue unavailable");
    expect(appWorker.addQueue).toHaveBeenCalledOnce();
  });

  it("defaults the push channel on existing notifications without adding delivery tracking", () => {
    const doc = NotificationModel.hydrate({
      _id: new Types.ObjectId(),
      user: userId,
      namespace: "web-app",
      channels: { inApp: true, email: false },
    });
    expect(doc.channels.push).toBe(false);
    expect(doc.toObject()).not.toHaveProperty("delivery");
  });

  it.each([
    { inApp: true, push: true },
    { inApp: false, push: true },
    { inApp: true, push: false },
  ])("emits enabled online channels to the user's room: $inApp / $push", async (channels) => {
    const doc = notification();
    vi.mocked(UserService.getUserById).mockResolvedValue({
      data: { ...user, notificationPreference: { ...channels, email: true } },
    });
    socketMocks.isRoomConnected.mockResolvedValue(true);
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);

    await NotificationService.deliverNotification(ctx, doc.id);
    expect(socketMocks.isRoomConnected).toHaveBeenCalledWith("/web-app", `user:${userId}`);
    expect(socketService.emitEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventName: "notifications", body: expect.objectContaining({ deliveryChannels: channels }) }),
      `user:${userId}`
    );
    expect(emailService.send).not.toHaveBeenCalled();
    expect(doc.status).toBe("pending");
  });

  it.each([
    { online: false, inApp: true, push: true },
    { online: true, inApp: false, push: false },
  ])("does not emit without an eligible connected socket", async ({ online, inApp, push }) => {
    const doc = notification();
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(UserService.getUserById).mockResolvedValue({
      data: { ...user, notificationPreference: { inApp, push, email: true } },
    });
    socketMocks.isRoomConnected.mockResolvedValue(online);
    await NotificationService.deliverNotification(ctx, doc.id);
    expect(socketService.emitEvent).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
    expect(doc.status).toBe("pending");
  });

  it("emails a still-pending notification even when the user is online", async () => {
    const doc = notification();
    socketMocks.isRoomConnected.mockResolvedValue(true);
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.claimEmail).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.finishEmail).mockResolvedValue(doc);
    vi.mocked(emailService.send).mockResolvedValue({ status: "success", data: null });
    await NotificationService.checkNotification(ctx, doc.id);
    expect(UserService.getUserById).toHaveBeenCalledWith(ctx, userId, {});
    expect(emailService.send).toHaveBeenCalledWith("notification", user.email.address, {
      title: "Title",
      message: "Message",
      platformUrl: "https://cp.example",
    });
    expect(NotificationRepo.finishEmail).toHaveBeenCalledWith(ctx, doc.id, true);
  });

  it("includes the admin app URL in admin notification emails", async () => {
    const doc = new NotificationModel({
      ...input,
      namespace: "admin-app",
      user: userId,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    vi.mocked(UserService.getUserById).mockResolvedValue({ data: { ...user, userType: "admin" } });
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.claimEmail).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.finishEmail).mockResolvedValue(doc);
    vi.mocked(adminEmailService.send).mockResolvedValue({ status: "success", data: null });

    await NotificationService.checkNotification(ctx, doc.id);

    expect(adminEmailService.send).toHaveBeenCalledWith("notification", user.email.address, {
      title: "Title",
      message: "Message",
      platformUrl: "https://admin.example",
    });
  });

  it("does not email when the notification was acknowledged or read", async () => {
    const doc = notification();
    doc.status = "read";
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    await NotificationService.checkNotification(ctx, doc.id);
    expect(NotificationRepo.claimEmail).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it("does not email when email is disabled", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(UserService.getUserById).mockResolvedValue({
      data: { ...user, notificationPreference: { inApp: true, push: true, email: false } },
    });
    await NotificationService.checkNotification(ctx, doc.id);
    expect(NotificationRepo.claimEmail).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it("does not email when acknowledgement wins the email claim", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.claimEmail).mockResolvedValue(null);
    await NotificationService.checkNotification(ctx, doc.id);
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it("resets a failed email and surfaces the failure without retrying", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.claimEmail).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.finishEmail).mockResolvedValue(doc);
    vi.mocked(emailService.send).mockResolvedValue({ status: "failed", data: mailError });
    await expect(NotificationService.checkNotification(ctx, doc.id)).rejects.toMatchObject({
      errorCode: 500,
      message: "Notification email failed",
      data: mailError,
    });
    expect(NotificationRepo.finishEmail).toHaveBeenCalledWith(ctx, doc.id, false);
  });

  it("propagates unexpected email errors to the worker without resetting the claim", async () => {
    const doc = notification();
    const emailError = new Error("mail unavailable");
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.claimEmail).mockResolvedValue(doc);
    vi.mocked(emailService.send).mockRejectedValue(emailError);
    await expect(NotificationService.checkNotification(ctx, doc.id)).rejects.toBe(emailError);
    expect(NotificationRepo.finishEmail).not.toHaveBeenCalled();
    expect(emailService.send).toHaveBeenCalledOnce();
  });

  it("throws an AppError when a reported email failure cannot be reset", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.getById).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.claimEmail).mockResolvedValue(doc);
    vi.mocked(emailService.send).mockResolvedValue({ status: "failed", data: mailError });
    vi.mocked(NotificationRepo.finishEmail).mockResolvedValue(null);
    await expect(NotificationService.checkNotification(ctx, doc.id)).rejects.toMatchObject({
      errorCode: 500,
      message: "Notification could not be reset",
      data: mailError,
    });
  });

  it("reports a notification whose transaction is not yet visible", async () => {
    vi.mocked(NotificationRepo.getById).mockResolvedValue(null);
    await expect(NotificationService.deliverNotification(ctx, userId)).rejects.toMatchObject({ errorCode: 404 });
    await expect(NotificationService.checkNotification(ctx, userId)).rejects.toMatchObject({ errorCode: 404 });
  });

  it("scopes read updates to the recipient and namespace", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.markRead).mockResolvedValue(null);
    vi.mocked(NotificationRepo.getOwned).mockResolvedValueOnce(doc).mockResolvedValueOnce(null);
    await NotificationService.markRead(ctx, doc.id, userId, "web-app");
    await expect(NotificationService.markRead(ctx, doc.id, "another-user", "admin-app")).rejects.toMatchObject({
      errorCode: 404,
    });
  });
});
