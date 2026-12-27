import { AppError, StatusCodes } from "@packages/core/res-config";
import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useApiCtx } from "../http-context";

const mocks = vi.hoisted(() => ({
  authenticateHttp: vi.fn(),
  validateHttpCommunity: vi.fn(),
  validateCommunityRole: vi.fn(),
}));

vi.mock("../http-headers", () => ({
  authenticateHttp: mocks.authenticateHttp,
  validateHttpCommunity: mocks.validateHttpCommunity,
}));
vi.mock("@/lib/ctx/auth", () => ({ authorizeAdmin: vi.fn() }));
vi.mock("@/modules/communities/services/community.ctx", () => ({
  validateCommunityRole: mocks.validateCommunityRole,
}));

describe("useApiCtx", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authenticateHttp.mockResolvedValue({ id: "user-1" });
    mocks.validateHttpCommunity.mockResolvedValue(undefined);
  });

  it("keeps role authorization when inactive subscriptions are allowed", async () => {
    const err = new AppError(StatusCodes.UNAUTHORIZED, "User not authorized");
    mocks.validateCommunityRole.mockResolvedValue({ isAuthorized: false, err });
    const req = { ctx: { requestSource: "web-app" } } as Request;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
      on: vi.fn(),
    } as unknown as Response;
    const next = vi.fn() as NextFunction;

    await useApiCtx({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: ["owner"] },
    })(req, res, next);

    expect(mocks.validateHttpCommunity).toHaveBeenCalledWith(req, { allowInactiveSubscription: true });
    expect(mocks.validateCommunityRole).toHaveBeenCalledWith(req.ctx, ["owner"]);
    expect(res.status).toHaveBeenCalledWith(StatusCodes.UNAUTHORIZED);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows an authorized owner to proceed when inactive subscriptions are allowed", async () => {
    mocks.validateCommunityRole.mockResolvedValue({ isAuthorized: true });
    const req = { ctx: { requestSource: "web-app" } } as Request;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), on: vi.fn() } as unknown as Response;
    const next = vi.fn() as NextFunction;

    await useApiCtx({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: ["owner"] },
    })(req, res, next);

    expect(mocks.authenticateHttp).toHaveBeenCalledWith(req, res);
    expect(mocks.validateCommunityRole).toHaveBeenCalledWith(req.ctx, ["owner"]);
    expect(next).toHaveBeenCalledOnce();
  });
});
