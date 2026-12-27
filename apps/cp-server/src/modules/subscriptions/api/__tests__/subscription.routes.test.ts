import type { Router } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { webAppSubscriptionRouter } from "../subscription.routes";
import { allCommunityAdmin } from "@/lib/definitions/roles";
import { useApiCtx } from "@/runtime/http/config/http-context";

vi.mock("@/runtime/http/config/http-context", () => ({
  useApiCtx: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()),
}));
vi.mock("../subscription.controller", () => ({
  SubscriptionController: { getCurrentCommunitySubscriptions: vi.fn(), subscribeToPlan: vi.fn() },
}));

describe("webAppSubscriptionRouter", () => {
  beforeEach(() => vi.clearAllMocks());

  it("allows subscription management without an active subscription while keeping role checks", () => {
    const router = { get: vi.fn(), post: vi.fn() };
    webAppSubscriptionRouter("/p", router as unknown as Router);

    expect(useApiCtx).toHaveBeenCalledWith({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: allCommunityAdmin },
    });
    expect(useApiCtx).toHaveBeenCalledWith({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: ["owner"] },
      dbTransaction: true,
    });
  });
});
