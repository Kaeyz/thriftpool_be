import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUtils } from "../../common/auth.utils";
import { AuthController } from "../auth.controller";

const mocks = vi.hoisted(() => ({ getUserById: vi.fn() }));
vi.mock("@/config/keys", () => ({ getKeys: () => ({ secretKey: "test-secret", appEnv: "test" }) }));
vi.mock("@/modules/users", () => ({
  UserService: { getUserById: mocks.getUserById },
  AdminAccountService: {},
  UserAccountService: {},
}));

const user = { id: "user-1", email: { address: "user@example.invalid" }, isSuspended: false };
const ctx = { requestSource: "web-app" } as const;
const makeResponse = () => ({ cookie: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() });

describe("refreshing the auth token", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T00:00:00.000Z"));
    mocks.getUserById.mockResolvedValue({ data: user });
  });

  afterEach(() => vi.useRealTimers());

  it("renews the cookie and extends the session beyond the original token's expiry", async () => {
    const originalToken = await AuthUtils.generateUserAuthToken(user as never, 24);
    vi.advanceTimersByTime(23 * 60 * 60 * 1000);
    const res = makeResponse();

    await AuthController.refreshAuthToken({ ctx, cookies: { webrtk: originalToken } } as never, res as never);

    const [name, renewedToken, options] = res.cookie.mock.calls[0];
    expect(name).toBe("webrtk");
    expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: "none", maxAge: 24 * 3600 * 1000 });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ authToken: expect.any(String) }) })
    );
    expect(res.json.mock.calls[0][0].data).not.toHaveProperty("refreshToken");

    vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    expect((await AuthUtils.verifyUserToken(originalToken)).err).toBeTruthy();
    expect((await AuthUtils.verifyUserToken(renewedToken)).jwt_payload?.id).toBe(user.id);
  });

  it.each([null, { ...user, isSuspended: true }])("rejects a missing or suspended user", async (data) => {
    mocks.getUserById.mockResolvedValue({ data });
    const token = await AuthUtils.generateUserAuthToken(user as never, 24);
    const res = makeResponse();

    await expect(
      AuthController.refreshAuthToken({ ctx, cookies: { webrtk: token } } as never, res as never)
    ).rejects.toMatchObject({ errorCode: 400 });
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("rejects an expired refresh token without renewing the cookie", async () => {
    const token = await AuthUtils.generateUserAuthToken(user as never, 24);
    vi.advanceTimersByTime(25 * 60 * 60 * 1000);
    const res = makeResponse();

    await expect(
      AuthController.refreshAuthToken({ ctx, cookies: { webrtk: token } } as never, res as never)
    ).rejects.toMatchObject({ errorCode: 400 });
    expect(res.cookie).not.toHaveBeenCalled();
  });
});
