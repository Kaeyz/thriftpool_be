import { CurrencyCode } from "@packages/core/enums";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Ctx } from "@/lib/ctx/ctx.types";
import type { ISCommunity } from "@/modules/communities/common/community.dto";
import { validateCommunity, validateCommunitySubscription } from "@/modules/communities/services/community.ctx";

const mocks = vi.hoisted(() => ({ getCommunityByKey: vi.fn() }));
vi.mock("@/modules/communities", () => ({ CommunityService: { getCommunityByKey: mocks.getCommunityByKey } }));
vi.mock("@/modules/community-members", () => ({ CommunityMemberService: {} }));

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
