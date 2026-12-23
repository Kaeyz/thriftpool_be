import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationModel } from "../db/notification.model";
import { NotificationRepo } from "../db/notification.repo";
import { NotificationService } from "./notification.service";
import { emailService } from "@/lib/helpers/email";
import { UserService } from "@/modules/users";
import type { ISUser } from "@/modules/users/common/user.dto";
import { socketService } from "@/runtime/socket";

const socketMocks = vi.hoisted(() => ({ fetchSockets: vi.fn(), inRoom: vi.fn(), getIO: vi.fn(), emitEvent: vi.fn() }));
vi.mock("../db/notification.repo", () => ({
  NotificationRepo: {
    create: vi.fn(),
    getAll: vi.fn(),
    getOwned: vi.fn(),
    markDelivered: vi.fn(),
    markRead: vi.fn(),
    claimNext: vi.fn(),
    startEmail: vi.fn(),
    finishEmail: vi.fn(),
    finishDelivery: vi.fn(),
    retry: vi.fn(),
  },
}));
vi.mock("@/config/keys", () => ({ getKeys: () => ({ webAppUrl: "https://app.example" }) }));
vi.mock("@/modules/users", () => ({ UserService: { getUserById: vi.fn() } }));
vi.mock("@/runtime/socket", () => ({ socketService: { getIO: socketMocks.getIO, emitEvent: socketMocks.emitEvent } }));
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
const notification = () => new NotificationModel({ ...input, user: userId, createdAt: new Date("2026-01-01T00:00:00.000Z") });

describe("NotificationService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(UserService.getUserById).mockResolvedValue({ data: user });
    socketMocks.getIO.mockReturnValue({ in: socketMocks.inRoom });
    socketMocks.inRoom.mockReturnValue({ fetchSockets: socketMocks.fetchSockets });
    socketMocks.fetchSockets.mockResolvedValue([]);
  });

  it("persists in the caller's context without emitting before commit", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.create).mockResolvedValue(doc);
    const result = await NotificationService.createNotification(ctx, input);
    expect(NotificationRepo.create).toHaveBeenCalledWith(ctx, input);
    expect(result.data).toMatchObject({ user: userId, namespace: "web-app", title: "Title" });
    expect(socketService.emitEvent).not.toHaveBeenCalled();
  });

  it("defaults the push channel for existing notifications", () => {
    const doc = NotificationModel.hydrate({
      _id: new Types.ObjectId(),
      user: userId,
      namespace: "web-app",
      channels: { inApp: true, email: false },
    });
    expect(doc.channels.push).toBe(false);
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
    socketMocks.fetchSockets.mockResolvedValue([{}]);
    vi.mocked(NotificationRepo.claimNext).mockResolvedValueOnce(doc).mockResolvedValueOnce(null);
    vi.mocked(NotificationRepo.finishDelivery).mockResolvedValue(doc);

    await NotificationService.processPending(ctx);
    expect(socketMocks.getIO).toHaveBeenCalledWith("/web-app");
    expect(socketMocks.inRoom).toHaveBeenCalledWith(`user:${userId}`);
    expect(socketService.emitEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventName: "notifications", body: expect.objectContaining({ deliveryChannels: channels }) }),
      `user:${userId}`
    );
    expect(emailService.send).not.toHaveBeenCalled();
    expect(NotificationRepo.finishDelivery).toHaveBeenCalledWith(ctx, doc.id, expect.any(String), false);
  });

  it("skips an online user with neither socket channel enabled, even when email is enabled", async () => {
    const doc = notification();
    vi.mocked(UserService.getUserById).mockResolvedValue({
      data: { ...user, notificationPreference: { inApp: false, push: false, email: true } },
    });
    socketMocks.fetchSockets.mockResolvedValue([{}]);
    vi.mocked(NotificationRepo.claimNext).mockResolvedValueOnce(doc).mockResolvedValueOnce(null);
    vi.mocked(NotificationRepo.finishDelivery).mockResolvedValue(doc);
    await NotificationService.processPending(ctx);
    expect(socketService.emitEvent).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
    expect(NotificationRepo.finishDelivery).toHaveBeenCalledWith(ctx, doc.id, expect.any(String), true);
  });

  it("emails an offline user when enabled", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.claimNext).mockResolvedValueOnce(doc).mockResolvedValueOnce(null);
    vi.mocked(NotificationRepo.startEmail).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.finishEmail).mockResolvedValue(doc);
    vi.mocked(emailService.send).mockResolvedValue({ status: "success", data: null });
    await NotificationService.processPending(ctx);
    expect(emailService.send).toHaveBeenCalledWith("notification", user.email.address, {
      title: "Title",
      message: "Message",
      platformUrl: "https://app.example",
    });
    expect(socketService.emitEvent).not.toHaveBeenCalled();
    expect(NotificationRepo.finishEmail).toHaveBeenCalledWith(ctx, doc.id, expect.any(String));
  });

  it("skips an offline user when email is disabled", async () => {
    const doc = notification();
    vi.mocked(UserService.getUserById).mockResolvedValue({
      data: { ...user, notificationPreference: { inApp: true, push: true, email: false } },
    });
    vi.mocked(NotificationRepo.claimNext).mockResolvedValueOnce(doc).mockResolvedValueOnce(null);
    vi.mocked(NotificationRepo.finishDelivery).mockResolvedValue(doc);
    await NotificationService.processPending(ctx);
    expect(emailService.send).not.toHaveBeenCalled();
    expect(socketService.emitEvent).not.toHaveBeenCalled();
    expect(NotificationRepo.finishDelivery).toHaveBeenCalledWith(ctx, doc.id, expect.any(String), true);
  });

  it("releases a failed email for retry and surfaces the failure", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.claimNext).mockResolvedValueOnce(doc);
    vi.mocked(NotificationRepo.startEmail).mockResolvedValue(doc);
    vi.mocked(NotificationRepo.retry).mockResolvedValue(doc);
    vi.mocked(emailService.send).mockRejectedValue(new Error("mail unavailable"));
    await expect(NotificationService.processPending(ctx)).rejects.toThrow("mail unavailable");
    expect(NotificationRepo.retry).toHaveBeenCalledWith(ctx, doc.id, expect.any(String), expect.any(Date));
  });

  it("does not email when acknowledgement wins the email claim", async () => {
    const doc = notification();
    vi.mocked(NotificationRepo.claimNext).mockResolvedValueOnce(doc).mockResolvedValueOnce(null);
    vi.mocked(NotificationRepo.startEmail).mockResolvedValue(null);
    vi.mocked(NotificationRepo.finishDelivery).mockResolvedValue(doc);
    await NotificationService.processPending(ctx);
    expect(emailService.send).not.toHaveBeenCalled();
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
