import type { Router } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WalletInputSchema, WalletListOptionsSchema, WalletQueryInputSchema } from "../../zod/wallet.zod";
import { WalletController } from "../wallet.controller";
import { adminAppWalletRouter, webAppWalletRouter } from "../wallet.routes";
import { AdminAppWalletSchemas, WebAppWalletSchemas } from "../wallet.schema";
import { adminPortalPermissionCodes } from "@/lib/permissions/admin-portal";
import { useApiCtx } from "@/runtime/http/config/http-context";

vi.mock("@/runtime/http/config/http-context", () => ({
  useApiCtx: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()),
}));

describe("webAppWalletRouter", () => {
  beforeEach(() => vi.clearAllMocks());

  it("registers community wallet creation for authenticated owners", () => {
    const router = { post: vi.fn(), get: vi.fn() };
    webAppWalletRouter("/web-app", router as unknown as Router);

    expect(router.post).toHaveBeenCalledWith(
      "/web-app/wallets/community",
      expect.any(Function),
      expect.any(Function),
      expect.any(Function)
    );
    expect(useApiCtx).toHaveBeenCalledWith({
      authenticate: true,
      requireCommunity: true,
      roleConfig: { community: ["owner"] },
    });
    expect(router.get).toHaveBeenCalledWith(
      "/web-app/wallets/community",
      expect.any(Function),
      expect.any(Function),
      expect.any(Function)
    );
  });

  it("registers authenticated personal wallet reads and creation", () => {
    const router = { post: vi.fn(), get: vi.fn() };
    webAppWalletRouter("/web-app", router as unknown as Router);

    expect(useApiCtx).toHaveBeenCalledWith({ authenticate: true });
    expect(router.get).toHaveBeenCalledWith(
      "/web-app/wallets/user",
      expect.any(Function),
      expect.any(Function),
      expect.any(Function)
    );
    expect(router.post).toHaveBeenCalledWith(
      "/web-app/wallets/user",
      expect.any(Function),
      expect.any(Function),
      expect.any(Function)
    );
  });

  it("accepts only a valid currency and strips client-supplied wallet fields", () => {
    expect(WalletInputSchema.parse({ currency: "NGN", community: "other", balance: "100", status: "active" })).toEqual({
      currency: "NGN",
    });
    expect(WalletInputSchema.safeParse({ currency: "INVALID" }).success).toBe(false);
    expect(WalletInputSchema.safeParse({}).success).toBe(false);
  });

  it("generates documentation schemas for the request and response", () => {
    expect(WebAppWalletSchemas.CommunityWalletInput).toMatchObject({ properties: { currency: expect.any(Object) } });
    expect(WebAppWalletSchemas.UserWalletInput).toMatchObject({ properties: { currency: expect.any(Object) } });
    expect(WebAppWalletSchemas.UserWallet).toMatchObject({ properties: { data: expect.any(Object) } });
    expect(WebAppWalletSchemas.CommunityWallet).toMatchObject({ properties: { data: expect.any(Object) } });
    expect(WebAppWalletSchemas.Wallets).toMatchObject({ properties: { data: expect.any(Object) } });
    expect(AdminAppWalletSchemas.Wallets).toMatchObject({ properties: { data: expect.any(Object) } });
  });

  it("strips scope filters from scoped queries while validating admin filters", () => {
    expect(
      WalletListOptionsSchema.parse({
        type: "platform",
        communityId: "507f1f77bcf86cd799439011",
        currency: "NGN",
        search: "example",
      })
    ).toEqual({ currency: "NGN", search: "example" });
    expect(WalletQueryInputSchema.safeParse({ userId: "invalid" }).success).toBe(false);
    expect(WalletQueryInputSchema.safeParse({ status: "invalid" }).success).toBe(false);
  });

  it.each([undefined, { id: "" }])("rejects community wallet reads without a community ID", async (community) => {
    await expect(
      WalletController.getCommunityWallets({ ctx: { requestSource: "web-app", community } } as never, {} as never)
    ).rejects.toMatchObject({ message: "Community context is required" });
  });

  it.each([undefined, { id: "" }])("rejects personal wallet reads without a user ID", async (loggedInUser) => {
    await expect(
      WalletController.getMyWallets({ ctx: { requestSource: "web-app", loggedInUser } } as never, {} as never)
    ).rejects.toMatchObject({ message: "User context is required" });
  });
});

describe("adminAppWalletRouter", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires the wallet-view permission for platform and all-wallet lists", () => {
    const router = { get: vi.fn() };
    adminAppWalletRouter("/admin-app", router as unknown as Router);

    expect(useApiCtx).toHaveBeenCalledWith({
      authenticate: true,
      roleConfig: { admin: [adminPortalPermissionCodes.general.viewWallets] },
    });
    expect(router.get.mock.calls.map(([path]) => path)).toEqual(["/admin-app/wallets/platform", "/admin-app/wallets"]);
  });
});
