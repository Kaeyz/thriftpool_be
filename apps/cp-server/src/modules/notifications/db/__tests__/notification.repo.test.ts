import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const query = {
    select: vi.fn(),
    sort: vi.fn(),
    skip: vi.fn(),
    limit: vi.fn(),
    then: (resolve: (value: unknown[]) => void) => resolve([]),
  };
  query.select.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  query.skip.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  return { findOneAndUpdate: vi.fn(), findOne: vi.fn(), find: vi.fn(() => query), countDocuments: vi.fn(), query };
});
vi.mock("../notification.model", () => ({ NotificationModel: mocks }));

import { NotificationRepo } from "../notification.repo";

const ctx = { requestSource: "web-app" } as const;

describe("NotificationRepo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.countDocuments.mockResolvedValue(0);
  });

  it("limits notification lists to the requested user and namespace", async () => {
    await NotificationRepo.getAll(ctx, { userId: "user", namespace: "web-app", page: 1, limit: 10 });
    expect(mocks.find).toHaveBeenCalledWith(
      { user: "user", namespace: "web-app" },
      null,
      expect.objectContaining({ session: undefined })
    );
    expect(mocks.countDocuments).toHaveBeenCalledWith({ user: "user", namespace: "web-app" }, expect.any(Object));
  });

  it("only updates notifications owned by the user in the selected namespace", async () => {
    mocks.findOneAndUpdate.mockResolvedValue(null);
    await NotificationRepo.markDelivered(ctx, "notification", "user", "web-app", "push");
    expect(mocks.findOneAndUpdate).toHaveBeenNthCalledWith(
      1,
      { _id: "notification", user: "user", namespace: "web-app", status: { $ne: "read" } },
      expect.any(Object),
      expect.any(Object)
    );
    expect(mocks.findOneAndUpdate).toHaveBeenNthCalledWith(
      2,
      { _id: "notification", user: "user", namespace: "web-app", status: "read" },
      { $set: { "channels.push": true } },
      expect.any(Object)
    );
  });

  it("only claims email for a pending notification", async () => {
    await NotificationRepo.claimEmail(ctx, "notification");
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "notification", status: "pending" },
      { $set: { status: "sending" } },
      expect.any(Object)
    );
  });

  it("records email delivery without overwriting a concurrent read", async () => {
    mocks.findOneAndUpdate.mockResolvedValueOnce(null).mockResolvedValueOnce({ status: "read" });
    await NotificationRepo.finishEmail(ctx, "notification", true);
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "notification", status: { $in: ["delivered", "read"] } },
      { $set: { "channels.email": true } },
      expect.any(Object)
    );
  });
});
