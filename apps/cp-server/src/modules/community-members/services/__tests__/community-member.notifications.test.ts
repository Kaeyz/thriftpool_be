import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  update: vi.fn(),
  createNotification: vi.fn(),
}));

vi.mock("../../db/community-member.repo", () => ({
  CommunityMemberRepo: { getById: mocks.getById, update: mocks.update },
}));
vi.mock("@/modules/notifications", () => ({
  NotificationService: { createNotification: mocks.createNotification },
}));
vi.mock("@/modules/users", () => ({ UserService: {} }));

import { CommunityMemberService } from "../community-member.service";

const createMember = (overrides: Record<string, unknown> = {}) => ({
  id: "member-id",
  user: { id: "member-user" },
  community: { id: "community-id", name: "Neighbors" },
  role: "member",
  status: "active",
  ...overrides,
  toJSON: () => ({ id: "member-id" }),
});

const ctx = { loggedInUser: { id: "admin-user" } } as never;

describe("community member notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getById.mockResolvedValue(createMember());
    mocks.update.mockImplementation(async (_ctx: unknown, _id: string, updates: Record<string, unknown>) =>
      createMember(updates)
    );
  });

  it("notifies the member when their role changes", async () => {
    await CommunityMemberService.updateMemberRole(ctx, "member-id", { role: "admin" });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "member-user",
        type: "community_member_role_updated",
        data: { communityId: "community-id", memberId: "member-id", role: "admin" },
      })
    );
  });

  it.each([
    ["suspended", () => CommunityMemberService.suspendMember(ctx, "member-id"), "community_member_suspended"],
    [
      "active",
      () => {
        mocks.getById.mockResolvedValue(createMember({ status: "suspended" }));
        return CommunityMemberService.unSuspendMember(ctx, "member-id");
      },
      "community_member_reactivated",
    ],
  ])("notifies the member when access changes to %s", async (status, action, type) => {
    await action();

    expect(mocks.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "member-user",
        type,
        data: { communityId: "community-id", memberId: "member-id", status },
      })
    );
  });
});
