import { CurrencyCode } from "@packages/core/enums";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Ctx } from "@/lib/ctx/ctx.types";
import type { ISCommunity } from "@/modules/communities/common/community.dto";
import {
  validateCommunity,
  validateCommunityRole,
  validateCommunitySubscription,
} from "@/modules/communities/services/community.ctx";

const mocks = vi.hoisted(() => ({ getCommunityByKey: vi.fn(), getCommunityMemberByUserId: vi.fn() }));
vi.mock("@/modules/communities", () => ({ CommunityService: { getCommunityByKey: mocks.getCommunityByKey } }));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: { getCommunityMemberByUserId: mocks.getCommunityMemberByUserId },
}));

const createCommunity = (planType: "free" | "paid"): ISCommunity => ({
  id: "community-1",
  key: "community-key",
  name: "Community",
  description: "Community description",
  logo: null,
  isSuspended: false,
  visibility: "private",
  planType,
  settings: { supportedCurrencies: [CurrencyCode.NGN] },
  createdAt: 0,
});

describe("validateCommunitySubscription", () => {
  beforeEach(() => vi.clearAllMocks());

  it("allows a free community without an active subscription", () => {
    const ctx: Ctx = { requestSource: "web-app", community: createCommunity("free") };

    expect(validateCommunitySubscription(ctx)).toBe(ctx);
  });

  describe("validateCommunityRole", () => {
    beforeEach(() => vi.resetAllMocks());

    it("allows an active member with an allowed role", async () => {
      const ctx: Ctx = { requestSource: "web-app", community: createCommunity("free") };
      const member = { role: "member", status: "active" };
      mocks.getCommunityMemberByUserId.mockResolvedValue({ data: member });

      expect(await validateCommunityRole(ctx, ["member"])).toEqual({ isAuthorized: true });
      expect(ctx.communityMember).toEqual(member);
    });

    it.each(["suspended", "rejected", "removed", "left"])("rejects a member with status %s", async (status) => {
      const ctx: Ctx = { requestSource: "web-app", community: createCommunity("free") };
      mocks.getCommunityMemberByUserId.mockResolvedValue({ data: { role: "owner", status } });

      const result = await validateCommunityRole(ctx, ["owner"]);
      expect(result.isAuthorized).toBe(false);
      expect(result.err?.message).toBe("Active community membership is required");
      expect(ctx.communityMember).toBeUndefined();
    });
  });

  it("rejects a paid community without an active subscription", () => {
    const ctx: Ctx = { requestSource: "web-app", community: createCommunity("paid") };

    expect(() => validateCommunitySubscription(ctx)).toThrow("Active community subscription is required");
  });

  it("allows subscription management for a valid community without an active subscription", async () => {
    const community = createCommunity("paid");
    const ctx: Ctx = { requestSource: "web-app" };
    mocks.getCommunityByKey.mockResolvedValue({ data: community });

    await expect(validateCommunity(ctx, community.key, { allowInactiveSubscription: true })).resolves.toMatchObject({
      community,
    });
  });

  it("still rejects an invalid community when subscription management is allowed", async () => {
    mocks.getCommunityByKey.mockResolvedValue({ data: null });
    await expect(validateCommunity({ requestSource: "web-app" }, "invalid", { allowInactiveSubscription: true })).rejects.toThrow(
      "Invalid Community key"
    );
  });

  it("rejects inactive subscriptions in community validation by default", async () => {
    const community = createCommunity("paid");
    mocks.getCommunityByKey.mockResolvedValue({ data: community });
    await expect(validateCommunity({ requestSource: "web-app" }, community.key)).rejects.toThrow(
      "Active community subscription is required"
    );
  });
});
