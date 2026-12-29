import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getByKey: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  createCommunityMember: vi.fn(),
  getCommunityMembers: vi.fn(),
  sanitize: vi.fn((community) => community),
}));

vi.mock("../../db/community.repo", () => ({
  CommunityRepo: {
    getByKey: mocks.getByKey,
    update: mocks.update,
    create: mocks.create,
  },
}));
vi.mock("../community.utils", () => ({
  CommunityUtils: {
    sanitize: mocks.sanitize,
  },
}));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: {
    createCommunityMember: mocks.createCommunityMember,
    getCommunityMembers: mocks.getCommunityMembers,
  },
}));

import { CommunityService } from "../community.service";

describe("CommunityService.createCommunity free plan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getByKey.mockResolvedValue(null);
  });

  it("sets a community's plan type through the community service", async () => {
    mocks.update.mockResolvedValue({ id: "community-1", planType: "paid" });

    await expect(CommunityService.setPlanType({} as never, "community-1", "paid")).resolves.toMatchObject({
      data: { id: "community-1", planType: "paid" },
      message: "Community plan type updated",
    });
    expect(mocks.update).toHaveBeenCalledWith(expect.anything(), "community-1", { planType: "paid" });
  });

  it("rejects creation when the user already owns a free community", async () => {
    mocks.getCommunityMembers.mockResolvedValue({
      data: { data: [{ community: { planType: "free" } }] },
      message: "Community members retrieved",
    });

    await expect(
      CommunityService.createCommunity({ loggedInUser: { id: "user-1" } } as never, {
        name: "Another community",
        key: "another-community",
        description: "Description",
        visibility: "private",
      })
    ).rejects.toThrow("You can only create one free community");

    expect(mocks.getCommunityMembers).toHaveBeenCalledWith(
      expect.anything(),
      { userId: "user-1", role: "owner", page: 1, limit: 1 },
      { paginate: false }
    );
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("allows creation if the user only owns paid communities and assigns the new one as free", async () => {
    mocks.getCommunityMembers.mockResolvedValue({
      data: { data: [{ community: { planType: "paid" } }] },
      message: "Community members retrieved",
    });
    mocks.create.mockResolvedValue({ id: "community-2" });
    mocks.createCommunityMember.mockResolvedValue({ data: {} });

    await CommunityService.createCommunity({ loggedInUser: { id: "user-1" } } as never, {
      name: "New community",
      key: "new-community",
      description: "Description",
      visibility: "private",
    });

    expect(mocks.create).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ planType: "free" }));
    expect(mocks.createCommunityMember).toHaveBeenCalledWith(expect.anything(), "community-2", {
      userId: "user-1",
      role: "owner",
    });
  });
});
