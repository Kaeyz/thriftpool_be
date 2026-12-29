import type { Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SubscriptionService } from "../../services/subscription.service";
import { SubscriptionController } from "../subscription.controller";

vi.mock("@packages/runtime/http", () => ({
  getApiSuccessResponse: (_res: Response, body: unknown) => body,
}));

vi.mock("../../services/subscription.service", () => ({
  SubscriptionService: { getSubscriptions: vi.fn() },
}));

describe("community subscriptions controller", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("uses the current community and whitelists supported query fields", async () => {
    const getSubscriptions = vi.spyOn(SubscriptionService, "getSubscriptions").mockResolvedValue({
      data: { data: [], count: 0, page: 1, limit: 10 },
      message: "Subscriptions retrieved",
    });
    const req = {
      ctx: { requestSource: "web-app", community: { id: "community-1" } },
      query: { page: 1, limit: 10, status: "active", communityId: "another-community", extra: "ignored" },
    } as unknown as Request;

    await SubscriptionController.getCurrentCommunitySubscriptions(req, {} as Response);

    expect(getSubscriptions).toHaveBeenCalledWith(req.ctx, {
      communityId: "community-1",
      page: 1,
      limit: 10,
      status: "active",
      pricingPlanId: undefined,
      sortDir: undefined,
      sortKey: undefined,
    });
  });

  it("rejects a missing community rather than listing all subscriptions", async () => {
    const getSubscriptions = vi.spyOn(SubscriptionService, "getSubscriptions");
    const req = { ctx: { requestSource: "web-app" }, query: {} } as unknown as Request;

    await expect(SubscriptionController.getCurrentCommunitySubscriptions(req, {} as Response)).rejects.toThrow(
      "Community context is required"
    );
    expect(getSubscriptions).not.toHaveBeenCalled();
  });
});
