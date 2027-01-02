import type { Server } from "http";
import type { AddressInfo } from "net";
import { AppError, StatusCodes } from "@packages/core/res-config";
import { createHttpServer } from "@packages/runtime/http";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import routes from "../index";
import docsConfig from "@/api-docs/config/config";
import { adminAppSchemas, webAppSchemas } from "@/api-docs/config/schemas";
import { resolveReqSrc } from "@/config/system-data";
import { CloudinaryService } from "@/lib/file-upload/cloudinary";
import { generalAdminPermissionCodes } from "@/lib/permissions/admin-portal/general";
import { AssetService } from "@/modules/assets";
import { AdminAppAuthSchemas } from "@/modules/auth/api/auth.admin-schema";
import { AuthService } from "@/modules/auth/services/auth.service";
import { CommunityMemberService } from "@/modules/community-members";
import { InvoiceService } from "@/modules/invoices";
import { NotificationService } from "@/modules/notifications";
import { AdminAppPricingPlanSchemas, WebAppPricingPlanSchemas } from "@/modules/pricing-plans/api/pricing-plan.schema";
import { PricingPlanApiService } from "@/modules/pricing-plans/services/pricing-plan.service";
import { RoleService } from "@/modules/roles";
import { AdminAppSubscriptionSchemas, WebAppSubscriptionSchemas } from "@/modules/subscriptions/api/subscription.schema";
import { SubscriptionService } from "@/modules/subscriptions/services/subscription.service";
import { TrustScoreService } from "@/modules/trust-scores";
import { AdminAccountService, UserService } from "@/modules/users";
import { AdminAppUserSchemas } from "@/modules/users/api/user.admin-schema";
import { UserRepo } from "@/modules/users/db/user.repo";
import { UserUtils } from "@/modules/users/services/user.utils";
import { AdminAppUtilsSchemas } from "@/modules/utils/api/utils.admin-schema";
import { Wallet } from "@/modules/wallets/db/wallet.model";
import { WalletRepo } from "@/modules/wallets/db/wallet.repo";
import { authenticateHttp, validateHttpCommunity } from "@/runtime/http/config/http-headers";

vi.mock("@/config/keys", () => ({
  getKeys: () => ({
    host: "http://localhost",
    appEnv: "test",
    serverUsername: "test",
    serverPassword: "test",
    secretKey: "test-secret",
    resendApiKey: "test",
    discord: { key: "test", guildName: "test" },
    cloudinaryKeys: { cloud_name: "test", api_key: "test", api_secret: "test" },
  }),
}));

vi.mock("@/runtime/http/config/http-headers", () => ({
  authenticateHttp: vi.fn(),
  validateHttpCommunity: vi.fn(),
}));

const auth = `Basic ${Buffer.from("test:test").toString("base64")}`;
let server: Server;
let baseUrl: string;

const request = (path: string, init: RequestInit = {}) =>
  fetch(`${baseUrl}${path}`, { ...init, headers: { authorization: auth, ...init.headers } });

describe("admin app routing", () => {
  beforeAll(async () => {
    const app = await createHttpServer({ setupInfra: async () => {}, cors: { allowedOrigins: [] } });
    app.use(resolveReqSrc);
    routes(app);
    server = await new Promise<Server>((resolve) => {
      const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("isolates admin docs and schema definitions from the web app", async () => {
    const adminDoc = docsConfig.adminAppDocsConfig;
    expect(adminDoc).toMatchObject({
      servers: [{ url: "http://localhost/admin-app" }],
      paths: {
        "/roles": expect.any(Object),
        "/auth/login": expect.any(Object),
        "/auth/onboarding": expect.any(Object),
        "/users/profile": expect.any(Object),
        "/users/all-admins": expect.objectContaining({ get: expect.any(Object) }),
        "/users/all-users": expect.objectContaining({ get: expect.any(Object) }),
        "/users": expect.objectContaining({ post: expect.any(Object) }),
        "/users/{id}": expect.objectContaining({ delete: expect.any(Object) }),
        "/pricing-plans": expect.objectContaining({ get: expect.any(Object), post: expect.any(Object) }),
        "/subscriptions": expect.objectContaining({ get: expect.any(Object), post: expect.any(Object) }),
        "/utils/schema": expect.any(Object),
      },
    });
    expect(adminDoc).not.toHaveProperty(["paths", "/pools"]);
    expect(adminDoc).not.toHaveProperty(["paths", "/auth/register"]);
    expect(adminDoc).not.toHaveProperty(["paths", "/auth/verify"]);
    expect(adminDoc).not.toHaveProperty(["paths", "/users", "get"]);
    expect(adminDoc).not.toHaveProperty(["paths", "/users/regular"]);
    expect(docsConfig.webAppDocsConfig).not.toHaveProperty(["paths", "/roles"]);
    expect(docsConfig.webAppDocsConfig).toHaveProperty(["paths", "/pricing-plans"]);
    expect(docsConfig.webAppDocsConfig).toHaveProperty(["paths", "/subscriptions", "post"]);
    expect(adminAppSchemas.LoginInput).toBe(AdminAppAuthSchemas.LoginInput);
    expect(adminAppSchemas.User).toBe(AdminAppUserSchemas.User);
    expect(adminAppSchemas.Currencies).toBe(AdminAppUtilsSchemas.Currencies);
    expect(adminAppSchemas.PricingPlanInput).toBe(AdminAppPricingPlanSchemas.PricingPlanInput);
    expect(adminAppSchemas.SubscriptionInput).toBe(AdminAppSubscriptionSchemas.SubscriptionInput);
    expect(webAppSchemas.WebAppSubscriptionInput).toBe(WebAppSubscriptionSchemas.WebAppSubscriptionInput);
    expect(webAppSchemas.PricingPlan).toBe(WebAppPricingPlanSchemas.PricingPlan);
    expect(adminAppSchemas.User).not.toBe(webAppSchemas.User);
    expect(adminAppSchemas.Currencies).not.toBe(webAppSchemas.Currencies);

    const [adminDocs, adminSchema, webSchema] = await Promise.all([
      request("/admin-app/docs"),
      request("/admin-app/utils/schema"),
      request("/web-app/utils/schema"),
    ]);
    expect(adminDocs.status).toBe(200);
    expect(adminSchema.status).toBe(200);
    const adminBody = await adminSchema.json();
    const webBody = await webSchema.json();
    expect(adminBody.data).toHaveProperty("RoleInput");
    expect(adminBody.data).toHaveProperty("PricingPlanInput");
    expect(adminBody.data).toHaveProperty("SubscriptionInput");
    expect(adminBody.data).not.toHaveProperty("Pool");
    expect(webBody.data).not.toHaveProperty("RoleInput");
    expect(webBody.data).toHaveProperty("PricingPlan");
    expect(webBody.data).toHaveProperty("WebAppSubscriptionInput");
    const uploadConfig = await (await request("/admin-app/utils/upload")).json();
    expect(uploadConfig.data.map((config: { entityName: string }) => config.entityName)).toEqual(["user"]);
  });

  it("allows a community owner to subscribe using the selected community context", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "owner-1", userType: "user", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    vi.mocked(validateHttpCommunity).mockImplementation(async (req) => {
      req.ctx.community = { id: "community-1" } as never;
      return req.ctx;
    });
    vi.spyOn(CommunityMemberService, "getCommunityMemberByUserId")
      .mockResolvedValueOnce({ data: { role: "owner", status: "active" } } as never)
      .mockResolvedValueOnce({ data: { role: "member", status: "active" } } as never);
    const subscribe = vi.spyOn(SubscriptionService, "createSubscriptionForCurrentCommunity").mockResolvedValue({
      data: {} as never,
      message: "Subscription created",
    });
    const session = {
      startTransaction: vi.fn(),
      commitTransaction: vi.fn().mockResolvedValue(undefined),
      abortTransaction: vi.fn().mockResolvedValue(undefined),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(session as never);

    const post = () =>
      request("/web-app/subscriptions", {
        method: "POST",
        headers: { "content-type": "application/json", "community-key": "community-key" },
        body: JSON.stringify({
          communityId: "507f1f77bcf86cd799439099",
          pricingPlanId: "507f1f77bcf86cd799439012",
          currency: "NGN",
        }),
      });

    expect((await post()).status).toBe(200);
    expect(subscribe).toHaveBeenCalledWith(expect.objectContaining({ community: { id: "community-1" }, session }), {
      pricingPlanId: "507f1f77bcf86cd799439012",
      currency: "NGN",
    });
    expect((await post()).status).toBe(403);
    expect(subscribe).toHaveBeenCalledOnce();
  });

  it("routes validated invoice queries through the community context", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "user-1", userType: "user", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });

    vi.mocked(validateHttpCommunity).mockImplementation(async (req) => {
      req.ctx.community = { id: "community-1" } as never;
      return req.ctx;
    });
    vi.spyOn(CommunityMemberService, "getCommunityMemberByUserId").mockResolvedValue({
      data: { id: "member-1", role: "member", status: "active" },
      message: "Retrieved",
    } as never);
    const getInvoices = vi.spyOn(InvoiceService, "getInvoices").mockResolvedValue({
      data: { data: [], count: 0, page: 2, limit: 5 },
      message: "Invoices retrieved",
    });
    const response = await request("/web-app/invoices?page=2&limit=5&turnNumber=3&type=pool");
    expect(response.status).toBe(200);
    expect(getInvoices).toHaveBeenCalledWith(
      expect.objectContaining({
        community: { id: "community-1" },
        communityMember: { id: "member-1", role: "member", status: "active" },
      }),
      expect.objectContaining({ page: 2, limit: 5, turnNumber: 3, type: "pool" })
    );
    expect((await request("/web-app/invoices?turnNumber=0")).status).toBe(422);
    expect(getInvoices).toHaveBeenCalledOnce();
  });

  it("limits member trust scores to the active community", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "user-1", userType: "user", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    vi.mocked(validateHttpCommunity).mockImplementation(async (req) => {
      req.ctx.community = { id: "community-1" } as never;
      return req.ctx;
    });
    const viewer = vi.spyOn(CommunityMemberService, "getCommunityMemberByUserId").mockResolvedValue({
      data: { id: "member-1", role: "member", status: "active" },
      message: "Retrieved",
    } as never);
    const getMember = vi.spyOn(CommunityMemberService, "getActiveCommunityMemberById").mockResolvedValue({
      data: { user: { id: "target-user" } },
      message: "Retrieved",
    } as never);
    const getScore = vi.spyOn(TrustScoreService, "getUserScore").mockResolvedValue({
      data: { totalAchievableScore: "140", totalEarnedScore: "40", trustScore: 2.86 },
      message: "Trust score retrieved",
    });
    const path = "/web-app/trust-scores/members/507f1f77bcf86cd799439012";
    expect((await request(path)).status).toBe(200);
    expect(getScore).toHaveBeenCalledWith(expect.anything(), "target-user");
    expect(getMember).toHaveBeenCalledWith(expect.anything(), "community-1", "507f1f77bcf86cd799439012");

    getMember.mockResolvedValue({ data: null, message: "Retrieved" });
    expect((await request(path)).status).toBe(404);
    expect(getScore).toHaveBeenCalledOnce();

    getMember.mockResolvedValue({
      data: { user: { id: "target-user" } },
      message: "Retrieved",
    } as never);
    viewer.mockResolvedValue({
      data: { id: "member-1", role: "member", status: "removed" },
      message: "Retrieved",
    } as never);
    expect((await request(path)).status).toBe(403);
    expect(getScore).toHaveBeenCalledOnce();
    expect(getMember).toHaveBeenCalledTimes(2);
  });

  it("scopes notification lists to the authenticated user and application", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "current-user", userType: "admin", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const list = vi.spyOn(NotificationService, "getUserNotifications").mockResolvedValue({
      data: { data: [], count: 0, page: 2, limit: 5 },
      message: "Notifications retrieved",
    });
    for (const app of ["web-app", "admin-app"] as const) {
      const response = await request(`/${app}/notifications?page=2&limit=5&userId=other&namespace=other`);
      expect(response.status).toBe(200);
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ requestSource: app }), {
        userId: "current-user",
        namespace: app,
        page: 2,
        limit: 5,
      });
    }
    expect((await request("/web-app/notifications?page=invalid")).status).toBe(422);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("onboards with a validated invitation and does not expose admin registration or verify", async () => {
    const user = { id: "user-id", email: { address: "admin@example.com", isVerified: false } };
    const lookup = vi.spyOn(UserRepo, "getByToken").mockResolvedValue(user as never);
    const update = vi.spyOn(UserRepo, "update").mockResolvedValue({ ...user, firstName: "Jane", lastName: "Doe" } as never);
    vi.spyOn(UserUtils, "sanitize").mockReturnValue({ id: "user-id" } as never);
    const post = (path: string, body: object) =>
      request(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

    const response = await post("/admin-app/auth/onboarding", { token: "123456", firstName: "Jane", lastName: "Doe" });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: { id: "user-id" }, message: "Onboarding Successful" });
    expect(lookup).toHaveBeenCalledWith(expect.objectContaining({ requestSource: "admin-app" }), "123456");
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ requestSource: "admin-app" }), "user-id", {
      firstName: "Jane",
      lastName: "Doe",
      email: { address: "admin@example.com", isVerified: true },
    });
    expect((await post("/admin-app/auth/onboarding", { token: "123456" })).status).toBe(422);
    expect((await post("/admin-app/auth/register", {})).status).toBe(404);
    expect((await post("/admin-app/auth/verify", {})).status).toBe(404);
    expect((await post("/web-app/auth/register", {})).status).toBe(422);
  });

  it("only permits profile uploads for the authenticated user", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "own-id", userType: "admin", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const getUser = vi.spyOn(UserRepo, "getById").mockResolvedValue({ isSuspended: false } as never);
    const updateUser = vi.spyOn(UserRepo, "update").mockResolvedValue({} as never);
    vi.spyOn(UserUtils, "sanitize").mockReturnValue({} as never);
    const assetId = "507f1f77bcf86cd799439011";
    const recordUpload = vi.spyOn(AssetService, "recordUpload").mockResolvedValue({
      data: { id: assetId } as never,
      message: "Recorded",
    });
    const upload = vi.spyOn(CloudinaryService, "upload").mockResolvedValue({
      status: "success",
      data: {
        fileId: "id",
        fileName: "profile.png",
        url: "https://example.com/profile.png",
        bytes: 5,
        resourceType: "image",
        metaData: {
          asset_id: "asset-id",
          public_id: "id",
          secure_url: "https://example.com/profile.png",
          resource_type: "image",
          bytes: 5,
          version: 1,
        },
      },
    });
    const post = (entityId: string, root = "admin-app") => {
      const body = new FormData();
      body.set("entityName", "user");
      body.set("useCase", "profile");
      body.set("entityId", entityId);
      body.set("file", new Blob(["image"], { type: "image/png" }), "profile.png");
      return request(`/${root}/utils/upload`, { method: "POST", body });
    };

    const forbidden = await post("other-id");
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toMatchObject({ message: "Cannot upload for another user" });
    expect(getUser).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expect((await post("own-id")).status).toBe(200);
    expect(upload).toHaveBeenCalledOnce();
    expect(recordUpload).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "admin-app" }),
      expect.objectContaining({
        category: "admin",
        usages: [{ entityName: "user", entityId: "own-id", useCase: "profile" }],
      })
    );
    expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ requestSource: "admin-app" }), "own-id", {
      profilePhoto: assetId,
    });
    expect((await post("other-id", "web-app")).status).toBe(403);
    expect((await post("own-id", "web-app")).status).toBe(200);
    expect(recordUpload).toHaveBeenLastCalledWith(
      expect.objectContaining({ requestSource: "web-app" }),
      expect.objectContaining({ category: "community" })
    );
    getUser.mockResolvedValueOnce(null);
    expect((await post("own-id")).status).toBe(400);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("requires an admin account and the relevant role permission", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const permission = String(req.headers.atk ?? "");
      const user = {
        id: "1",
        userType: permission === "ordinary-user" ? "user" : "admin",
        roles: [{ permissions: [permission] }],
      };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });

    expect((await request("/admin-app/roles/permissions", { headers: { atk: "ordinary-user" } })).status).toBe(403);
    expect((await request("/admin-app/roles/permissions", { headers: { atk: "unrelated" } })).status).toBe(403);
    expect(
      (await request("/admin-app/roles/permissions", { headers: { atk: generalAdminPermissionCodes.viewPermissions } })).status
    ).toBe(200);
    expect((await request("/admin-app/roles/permissions", { headers: { atk: "sys:adm:*" } })).status).toBe(200);
    expect((await request("/admin-app/roles/permissions", { headers: { atk: generalAdminPermissionCodes.all } })).status).toBe(
      200
    );
    expect((await request("/admin-app/pools")).status).toBe(404);
  });

  it("enforces view and manage role permissions independently", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { userType: "admin", roles: [{ permissions: [String(req.headers.atk)] }] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });

    const list = vi.spyOn(RoleService, "getRoles").mockResolvedValueOnce({
      data: { data: [], count: 0, page: 2, limit: 5 },
      message: "Roles retrieved",
    });
    const create = vi.spyOn(RoleService, "createCustomRole").mockResolvedValueOnce({
      data: {} as never,
      message: "Role created",
    });
    const input = JSON.stringify({ name: "Ops", description: "Operations", permissions: ["ad:rls:vw"] });

    expect(
      (await request("/admin-app/roles?page=2&limit=5", { headers: { atk: generalAdminPermissionCodes.viewRoles } })).status
    ).toBe(200);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "admin-app" }),
      expect.objectContaining({ page: 2, limit: 5 })
    );
    const post = (permission: string) =>
      request("/admin-app/roles", {
        method: "POST",
        headers: { "content-type": "application/json", atk: permission },
        body: input,
      });
    expect((await post(generalAdminPermissionCodes.viewRoles)).status).toBe(403);
    expect((await post(generalAdminPermissionCodes.manageRoles)).status).toBe(200);
    expect(create).toHaveBeenCalledOnce();
  });

  it("enforces independent view and manage subscription permissions", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { userType: "admin", roles: [{ permissions: [String(req.headers.atk)] }] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });

    const list = vi.spyOn(SubscriptionService, "getSubscriptions").mockResolvedValue({
      data: { data: [], count: 0, page: 1, limit: 10 },
      message: "Subscriptions retrieved",
    });
    const create = vi.spyOn(SubscriptionService, "createSubscription").mockResolvedValue({
      data: {} as never,
      message: "Subscription created",
    });
    const session = {
      startTransaction: vi.fn(),
      commitTransaction: vi.fn().mockResolvedValue(undefined),
      abortTransaction: vi.fn().mockResolvedValue(undefined),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    const body = JSON.stringify({
      communityId: "507f1f77bcf86cd799439011",
      pricingPlanId: "507f1f77bcf86cd799439012",
      currency: "NGN",
    });

    expect(
      (
        await request("/admin-app/subscriptions?page=1&limit=10", {
          headers: { atk: generalAdminPermissionCodes.viewSubscriptions },
        })
      ).status
    ).toBe(200);
    expect(
      (
        await request("/admin-app/subscriptions?page=1&limit=10", {
          headers: { atk: generalAdminPermissionCodes.manageSubscriptions },
        })
      ).status
    ).toBe(403);
    expect(
      (
        await request("/admin-app/subscriptions", {
          method: "POST",
          headers: { atk: generalAdminPermissionCodes.viewSubscriptions, "content-type": "application/json" },
          body,
        })
      ).status
    ).toBe(403);
    expect(
      (
        await request("/admin-app/subscriptions", {
          method: "POST",
          headers: { atk: generalAdminPermissionCodes.manageSubscriptions, "content-type": "application/json" },
          body,
        })
      ).status
    ).toBe(200);
    expect(list).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledOnce();
  });

  it("restricts wallet lists to admins with the wallet-view permission", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { userType: "admin", roles: [{ permissions: [String(req.headers.atk)] }] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const list = vi.spyOn(WalletRepo, "getAll").mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });
    const ensure = vi.spyOn(WalletRepo, "ensurePlatformWallet");
    const allowed = { atk: generalAdminPermissionCodes.viewWallets };
    const denied = { atk: generalAdminPermissionCodes.viewUsers };

    expect((await request("/admin-app/wallets", { headers: denied })).status).toBe(403);
    expect((await request("/admin-app/wallets/platform", { headers: denied })).status).toBe(403);
    expect(
      (await request("/admin-app/wallets?type=community&currency=NGN&status=active&search=acct", { headers: allowed })).status
    ).toBe(200);
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ requestSource: "admin-app" }),
      expect.objectContaining({ type: "community", currency: "NGN", status: "active", search: "acct" })
    );
    const platformPath =
      "/admin-app/wallets/platform?type=community&communityId=507f1f77bcf86cd799439011&userId=507f1f77bcf86cd799439012&currency=USD&search=platform";
    expect((await request(platformPath, { headers: allowed })).status).toBe(200);
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ requestSource: "admin-app" }),
      expect.objectContaining({ type: "platform", currency: "USD", search: "platform" })
    );
    expect(list.mock.calls[1][1]).not.toHaveProperty("communityId");
    expect(list.mock.calls[1][1]).not.toHaveProperty("userId");
    expect(ensure).not.toHaveBeenCalled();
    expect((await request("/admin-app/wallets?userId=invalid", { headers: allowed })).status).toBe(422);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("restricts community wallet reads to owners and the selected community", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "owner-id", userType: "user", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    vi.mocked(validateHttpCommunity).mockImplementation(async (req) => {
      req.ctx.community = { id: "community-id" } as never;
      return req.ctx;
    });
    vi.spyOn(CommunityMemberService, "getCommunityMemberByUserId")
      .mockResolvedValueOnce({ data: { role: "owner", status: "active" } } as never)
      .mockResolvedValueOnce({ data: { role: "admin", status: "active" } } as never);
    const list = vi.spyOn(WalletRepo, "getAll").mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });
    const path =
      "/web-app/wallets/community?type=platform&communityId=507f1f77bcf86cd799439011&userId=507f1f77bcf86cd799439012&currency=NGN&search=kyc";

    expect((await request(path, { headers: { "community-key": "community-key" } })).status).toBe(200);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "web-app" }),
      expect.objectContaining({ type: "community", communityId: "community-id", currency: "NGN", search: "kyc" })
    );
    expect(list.mock.calls[0][1]).not.toHaveProperty("userId");
    expect((await request(path, { headers: { "community-key": "community-key" } })).status).toBe(403);
    expect(list).toHaveBeenCalledOnce();
  });

  it("restricts personal wallet reads and creation to the authenticated user", async () => {
    const userId = "507f1f77bcf86cd799439011";
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      if (!req.headers.atk) throw new AppError(StatusCodes.UNAUTHENTICATED, "Authentication required");
      const user = { id: userId, userType: "user", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const list = vi.spyOn(WalletRepo, "getAll").mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });
    const lookup = vi.spyOn(WalletRepo, "getByUserAndCurrency").mockResolvedValue(null);
    const wallet = new Wallet({
      ref: "WLT-user",
      type: "user",
      user: userId,
      currency: "NGN",
      createdAt: new Date("2026-01-15T00:00:00.000Z"),
      updatedAt: new Date("2026-01-15T00:00:00.000Z"),
    });
    const create = vi.spyOn(WalletRepo, "create").mockResolvedValue(wallet);
    const path =
      "/web-app/wallets/user?type=platform&userId=507f1f77bcf86cd799439012&communityId=507f1f77bcf86cd799439013&search=test";
    const body = JSON.stringify({ currency: "NGN", user: "507f1f77bcf86cd799439012", type: "platform", balance: "100" });

    expect((await request(path)).status).toBe(401);
    expect(
      (await request("/web-app/wallets/user", { method: "POST", headers: { "content-type": "application/json" }, body })).status
    ).toBe(401);
    expect((await request(path, { headers: { atk: "token" } })).status).toBe(200);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "web-app" }),
      expect.objectContaining({ type: "user", userId, search: "test" })
    );
    expect(list.mock.calls[0][1]).not.toHaveProperty("communityId");
    const response = await request("/web-app/wallets/user", {
      method: "POST",
      headers: { atk: "token", "content-type": "application/json" },
      body,
    });
    expect(response.status).toBe(200);
    expect(lookup).toHaveBeenCalledWith(expect.objectContaining({ requestSource: "web-app" }), userId, "NGN");
    expect(create).toHaveBeenCalledWith(expect.anything(), { type: "user", user: userId, currency: "NGN" });
    expect(await response.json()).toMatchObject({ data: { type: "user", user: userId, currency: "NGN", balance: "0" } });
  });

  it("limits pricing plan management to the corresponding admin permissions", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "1", userType: "admin", roles: [{ permissions: [String(req.headers.atk)] }] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const list = vi.spyOn(PricingPlanApiService, "getPricingPlans").mockResolvedValue({
      data: { data: [], count: 0, page: 1, limit: 10 },
      message: "Pricing Plans Retrieved",
    });
    const create = vi.spyOn(PricingPlanApiService, "createPricingPlan").mockResolvedValue({
      data: {} as never,
      message: "Created",
    });
    const view = { atk: generalAdminPermissionCodes.viewPricingPlans };
    const manage = { atk: generalAdminPermissionCodes.managePricingPlans };
    const input = {
      name: "Basic",
      description: "Basic plan",
      type: "general",
      features: {
        noOfMembers: 15,
        noOfActivePools: 1,
        noOfPoolSlots: 7,
      },
      defaultDurationInMonths: 1,
      priceOptions: { NGN: 1, USD: 1, EUR: 1, GBP: 1 },
    };

    expect((await request("/admin-app/pricing-plans", { headers: manage })).status).toBe(403);
    expect((await request("/admin-app/pricing-plans", { headers: view })).status).toBe(200);
    expect(list).toHaveBeenCalledOnce();
    expect(
      (
        await request("/admin-app/pricing-plans", {
          method: "POST",
          headers: { ...view, "content-type": "application/json" },
          body: JSON.stringify(input),
        })
      ).status
    ).toBe(403);
    expect(
      (
        await request("/admin-app/pricing-plans", {
          method: "POST",
          headers: { ...manage, "content-type": "application/json" },
          body: JSON.stringify(input),
        })
      ).status
    ).toBe(200);
    expect(create).toHaveBeenCalledOnce();
  });

  it("serves only general pricing plans through the public web app", async () => {
    const list = vi.spyOn(PricingPlanApiService, "getPricingPlans").mockResolvedValue({
      data: { data: [], count: 0, page: 1, limit: 10 },
      message: "Pricing Plans Retrieved",
    });

    expect((await request("/web-app/pricing-plans?type=custom")).status).toBe(200);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "web-app" }),
      expect.objectContaining({ type: "general" })
    );
  });

  it("enforces user permissions, scopes admin lists, and wires management routes", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "1", userType: "admin", roles: [{ permissions: [String(req.headers.atk)] }] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const list = vi.spyOn(AdminAccountService, "getAdmins").mockResolvedValue({
      data: { data: [], count: 0, page: 1, limit: 10 },
      message: "Admins retrieved",
    });
    const suspend = vi.spyOn(AdminAccountService, "suspendUser").mockResolvedValue({ data: {} as never, message: "Suspended" });
    const activate = vi.spyOn(AdminAccountService, "activateUser").mockResolvedValue({ data: {} as never, message: "Activated" });
    const resend = vi.spyOn(AdminAccountService, "resendAdminInvite").mockResolvedValue({ data: {} as never, message: "Sent" });
    const deleteUnverified = vi
      .spyOn(AdminAccountService, "deleteUnverifiedUser")
      .mockResolvedValue({ data: null, message: "Deleted" });
    const roles = vi.spyOn(AdminAccountService, "setUserRoles").mockResolvedValue({ data: {} as never, message: "Updated" });
    const invite = vi.spyOn(AdminAccountService, "inviteAdmin").mockResolvedValue({ data: {} as never, message: "Sent" });
    const photo = vi.spyOn(UserService, "removeMyPicture").mockResolvedValue({ data: {} as never, message: "Removed" });
    const view = { atk: generalAdminPermissionCodes.viewUsers };
    const manage = { atk: generalAdminPermissionCodes.manageUsers };
    const userId = "507f1f77bcf86cd799439012";
    expect((await request("/admin-app/users/all-admins?userType=user&page=2", { headers: view })).status).toBe(200);
    expect(list).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ userType: "admin", page: 2 }));
    expect((await request("/admin-app/users/all-admins", { headers: manage })).status).toBe(403);
    for (const action of ["suspend", "activate", "resend-invite"]) {
      expect((await request(`/admin-app/users/${userId}/${action}`, { headers: view })).status).toBe(403);
      expect((await request(`/admin-app/users/invalid/${action}`, { headers: manage })).status).toBe(422);
      expect((await request(`/admin-app/users/${userId}/${action}`, { headers: manage })).status).toBe(200);
    }
    expect(suspend).toHaveBeenCalledOnce();
    expect(activate).toHaveBeenCalledOnce();
    expect(resend).toHaveBeenCalledOnce();
    expect((await request(`/admin-app/users/${userId}`, { method: "DELETE", headers: view })).status).toBe(403);
    expect((await request("/admin-app/users/invalid", { method: "DELETE", headers: manage })).status).toBe(422);
    expect((await request(`/admin-app/users/${userId}`, { method: "DELETE", headers: manage })).status).toBe(200);
    expect(deleteUnverified).toHaveBeenCalledWith(expect.anything(), userId);
    const jsonHeaders = { ...manage, "content-type": "application/json" };
    const roleIds = ["507f1f77bcf86cd799439011"];
    expect(
      (
        await request("/admin-app/users/invalid/set-roles", {
          method: "PUT",
          headers: jsonHeaders,
          body: JSON.stringify({ roleIds }),
        })
      ).status
    ).toBe(422);
    expect(
      (
        await request(`/admin-app/users/${userId}/set-roles`, {
          method: "PUT",
          headers: jsonHeaders,
          body: JSON.stringify({ roleIds: [] }),
        })
      ).status
    ).toBe(422);
    expect(
      (
        await request(`/admin-app/users/${userId}/set-roles`, {
          method: "PUT",
          headers: jsonHeaders,
          body: JSON.stringify({ roleIds }),
        })
      ).status
    ).toBe(200);
    expect(roles).toHaveBeenCalledWith(expect.anything(), userId, { roleIds });
    expect(
      (
        await request("/admin-app/users", {
          method: "POST",
          headers: jsonHeaders,
          body: JSON.stringify({ emailAddress: "admin@example.com", roleIds }),
        })
      ).status
    ).toBe(200);
    expect(invite).toHaveBeenCalledOnce();
    expect((await request("/admin-app/users/profile-photo", { method: "DELETE", headers: view })).status).toBe(200);
    expect(photo).toHaveBeenCalledOnce();
  });

  it("lists only regular users with the view-users permission", async () => {
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const permission = String(req.headers.atk ?? "");
      const user = {
        id: "1",
        userType: permission === "ordinary-user" ? "user" : "admin",
        roles: [{ permissions: [permission] }],
      };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const list = vi.spyOn(UserService, "getUsers").mockResolvedValue({
      data: { data: [], count: 0, page: 2, limit: 5 },
      message: "Users retrieved",
    });
    const path = "/admin-app/users/all-users";
    expect((await request(path, { headers: { atk: "ordinary-user" } })).status).toBe(403);
    expect((await request(path, { headers: { atk: generalAdminPermissionCodes.manageUsers } })).status).toBe(403);
    expect((await request(`${path}?page=invalid`, { headers: { atk: generalAdminPermissionCodes.viewUsers } })).status).toBe(422);
    const response = await request(`${path}?page=2&limit=5&userType=admin&unexpected=value`, {
      headers: { atk: generalAdminPermissionCodes.viewUsers },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ message: "Users retrieved", data: { page: 2, limit: 5 } });
    expect(list).toHaveBeenCalledOnce();
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "admin-app" }),
      expect.objectContaining({ userType: "user", page: 2, limit: 5 })
    );
    expect(list.mock.calls[0][1]).not.toHaveProperty("unexpected");
  });

  it("uses a separate refresh cookie and passes admin context to auth and user routes", async () => {
    const login = vi.spyOn(AuthService, "loginWithPassword").mockResolvedValueOnce({
      data: { authToken: "access", refreshToken: "refresh" },
      message: "Logged in",
    });
    vi.mocked(authenticateHttp).mockImplementation(async (req) => {
      const user = { id: "1", userType: "admin", roles: [] };
      req.ctx.loggedInUser = user as never;
      return user as never;
    });
    const update = vi.spyOn(UserService, "updateMyProfile").mockResolvedValueOnce({ data: {} as never, message: "Updated" });

    const response = await request("/admin-app/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailAddress: "admin@example.com", password: "Password1!" }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("adminrtk=refresh");
    expect(login).toHaveBeenCalledWith(
      expect.objectContaining({ requestSource: "admin-app" }),
      expect.objectContaining({ emailAddress: "admin@example.com" })
    );
    const refresh = vi.spyOn(AuthService, "refreshAuthToken").mockResolvedValueOnce({
      data: { authToken: "new-access", refreshToken: "new-refresh" },
      message: "Refreshed",
    });
    const refreshResponse = await request("/admin-app/auth/refresh-token", {
      headers: { cookie: "webrtk=other; adminrtk=refresh" },
    });
    expect(refreshResponse.status).toBe(200);
    expect(refreshResponse.headers.get("set-cookie")).toContain("adminrtk=new-refresh");
    expect(await refreshResponse.json()).toMatchObject({ data: { authToken: "new-access" } });
    expect(refresh).toHaveBeenCalledWith(expect.objectContaining({ requestSource: "admin-app" }), "refresh");

    const profile = await request("/admin-app/users/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: "Admin", lastName: "User" }),
    });
    expect(profile.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ requestSource: "admin-app" }), {
      firstName: "Admin",
      lastName: "User",
    });
  });
});
