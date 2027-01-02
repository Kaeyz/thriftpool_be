import { AppError, StatusCodes } from "@packages/core/res-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as resp from "../../common/user.res";
import { UserRepo } from "../../db/user.repo";
import type { UserDoc } from "../../db/user.types";
import { AdminAccountService } from "../admin-account.service";
import { UserUtils } from "../user.utils";
import { SUPER_ADMIN_EMAIL } from "@/config/admin";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { adminEmailService } from "@/lib/helpers/email";
import { expectAppError } from "@/lib/helpers/test";
import { AdminRoleService, RoleService } from "@/modules/roles";

vi.mock("../../db/user.repo");
vi.mock("@/lib/helpers/email", () => ({ adminEmailService: { send: vi.fn() } }));
vi.mock("@/modules/roles", () => ({
  AdminRoleService: { getDefaultAdminRole: vi.fn() },
  RoleService: { validateRoleIds: vi.fn() },
}));

const ctx: Ctx = { requestSource: "system" };
const sanitizedUser = { id: "user-id", userType: "admin" };

const mockUser = (overrides: Partial<UserDoc> = {}) =>
  ({
    id: "user-id",
    firstName: "Admin",
    lastName: "User",
    email: { address: "admin@example.com", isVerified: false },
    userType: "admin",
    roles: [],
    token: { value: "123456", expiry: Date.now() + 1000 },
    password: undefined,
    ...overrides,
  }) as UserDoc;

describe("AdminAccountService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.spyOn(UserUtils, "sanitize").mockReturnValue(sanitizedUser as never);
    vi.mocked(adminEmailService.send).mockResolvedValue({ status: "success", data: null });
  });

  it("onboards using a valid token without consuming it", async () => {
    const user = mockUser({ firstName: undefined, lastName: undefined });
    const updatedUser = mockUser({ firstName: "Jane", lastName: "Doe" });
    const input = { token: "123456", firstName: "Jane", lastName: "Doe" };
    vi.mocked(UserRepo.getByToken).mockResolvedValueOnce(user);
    vi.mocked(UserRepo.update).mockResolvedValueOnce(updatedUser);

    await expect(AdminAccountService.tokenOnboarding(ctx, input)).resolves.toEqual({
      data: sanitizedUser,
      message: resp.ONBOARDING_SUCCESSFUL,
    });
    expect(UserRepo.getByToken).toHaveBeenCalledWith(ctx, input.token);
    expect(UserRepo.update).toHaveBeenCalledWith(ctx, user.id, {
      firstName: "Jane",
      lastName: "Doe",
      email: { address: user.email.address, isVerified: true },
    });
  });

  it("rejects an invalid or expired onboarding token", async () => {
    vi.mocked(UserRepo.getByToken).mockResolvedValueOnce(null);

    await expectAppError(
      () => AdminAccountService.tokenOnboarding(ctx, { token: "123456", firstName: "Jane", lastName: "Doe" }),
      new AppError(StatusCodes.BAD_REQUEST, resp.INVALID_TOKEN)
    );
    expect(UserRepo.update).not.toHaveBeenCalled();
  });

  it("reports a user removed during onboarding", async () => {
    vi.mocked(UserRepo.getByToken).mockResolvedValueOnce(mockUser());
    vi.mocked(UserRepo.update).mockResolvedValueOnce(null);

    await expectAppError(
      () => AdminAccountService.tokenOnboarding(ctx, { token: "123456", firstName: "Jane", lastName: "Doe" }),
      new AppError(StatusCodes.BAD_REQUEST, resp.USER_NOT_FOUND)
    );
  });

  it("creates and emails the configured super admin", async () => {
    const user = mockUser({
      email: { address: SUPER_ADMIN_EMAIL, isVerified: false },
      firstName: undefined,
      lastName: undefined,
    });
    vi.mocked(UserRepo.getByEmail).mockResolvedValueOnce(null);
    vi.mocked(AdminRoleService.getDefaultAdminRole).mockResolvedValueOnce({
      data: { id: "default-role-id" },
      message: "Default role retrieved",
    } as never);
    vi.mocked(UserRepo.create).mockResolvedValueOnce(user);

    await expect(AdminAccountService.createSuperAdmin(ctx)).resolves.toEqual({
      data: sanitizedUser,
      message: resp.INVITE_SENT,
    });

    expect(UserRepo.create).toHaveBeenCalledWith(ctx, {
      email: { address: SUPER_ADMIN_EMAIL, isVerified: false },
      roles: ["default-role-id"],
      token: expect.any(Object),
      userType: "admin",
    });
    expect(adminEmailService.send).toHaveBeenCalledWith("welcomeEmail", SUPER_ADMIN_EMAIL, {
      name: "there",
      token: "123456",
    });
  });

  it("creates an admin with validated role IDs and sends an invitation", async () => {
    const user = mockUser({ firstName: undefined, lastName: undefined });
    const input = { emailAddress: "admin@example.com", roleIds: ["role-id"] };
    vi.mocked(UserRepo.getByEmail).mockResolvedValueOnce(null);
    vi.mocked(RoleService.validateRoleIds).mockResolvedValueOnce({ data: [], message: "Roles validated" });
    vi.mocked(UserRepo.create).mockResolvedValueOnce(user);

    await expect(AdminAccountService.inviteAdmin(ctx, input)).resolves.toEqual({
      data: sanitizedUser,
      message: resp.INVITE_SENT,
    });

    expect(RoleService.validateRoleIds).toHaveBeenCalledWith(ctx, input.roleIds);
    expect(UserRepo.create).toHaveBeenCalledWith(ctx, {
      email: { address: input.emailAddress, isVerified: false },
      roles: input.roleIds,
      token: expect.any(Object),
      userType: "admin",
    });
    expect(adminEmailService.send).toHaveBeenCalledWith("welcomeEmail", input.emailAddress, {
      name: "there",
      token: "123456",
    });
  });

  it("rejects an email that already belongs to a user", async () => {
    vi.mocked(UserRepo.getByEmail).mockResolvedValueOnce(mockUser());

    await expectAppError(
      () => AdminAccountService.inviteAdmin(ctx, { emailAddress: "admin@example.com", roleIds: ["role-id"] }),
      new AppError(StatusCodes.BAD_REQUEST, resp.USER_WITH_EMAIL_EXIST)
    );
    expect(RoleService.validateRoleIds).not.toHaveBeenCalled();
    expect(UserRepo.create).not.toHaveBeenCalled();
  });

  it("surfaces invitation delivery failures", async () => {
    vi.mocked(UserRepo.getByEmail).mockResolvedValueOnce(null);
    vi.mocked(RoleService.validateRoleIds).mockResolvedValueOnce({ data: [], message: "Roles validated" });
    vi.mocked(UserRepo.create).mockResolvedValueOnce(mockUser());
    vi.mocked(adminEmailService.send).mockResolvedValueOnce({ status: "failed", data: {} } as never);

    await expectAppError(
      () => AdminAccountService.inviteAdmin(ctx, { emailAddress: "admin@example.com", roleIds: ["role-id"] }),
      new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Failed to send admin invitation")
    );
  });

  it("does not resend invitations to non-admin users", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ userType: "user" }));

    await expectAppError(
      () => AdminAccountService.resendAdminInvite(ctx, "user-id"),
      new AppError(StatusCodes.BAD_REQUEST, resp.WRONG_USER_TYPE)
    );
    expect(UserRepo.update).not.toHaveBeenCalled();
  });

  it.each([undefined, "Jane"])("resends invitations when the admin name is %s", async (firstName) => {
    const user = mockUser({ firstName, lastName: undefined });
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(user);
    vi.mocked(UserRepo.update).mockResolvedValueOnce(user);

    await AdminAccountService.resendAdminInvite(ctx, user.id);
    expect(adminEmailService.send).toHaveBeenCalledWith("welcomeEmail", user.email.address, {
      name: firstName || "there",
      token: "123456",
    });
  });

  it("deletes unverified users", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ userType: "user" }));
    vi.mocked(UserRepo.deleteUnverified).mockResolvedValueOnce(mockUser({ userType: "user" }));

    await expect(AdminAccountService.deleteUnverifiedUser(ctx, "user-id")).resolves.toEqual({
      data: null,
      message: resp.USER_DELETED,
    });
    expect(UserRepo.deleteUnverified).toHaveBeenCalledWith(ctx, "user-id");
  });

  it("does not delete verified or missing users", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ email: { address: "admin@example.com", isVerified: true } }));
    await expectAppError(
      () => AdminAccountService.deleteUnverifiedUser(ctx, "user-id"),
      new AppError(StatusCodes.BAD_REQUEST, resp.USER_ACCOUNT_ALREADY_VERIFIED)
    );
    expect(UserRepo.deleteUnverified).not.toHaveBeenCalled();

    vi.mocked(UserRepo.getById).mockResolvedValueOnce(null);
    await expectAppError(
      () => AdminAccountService.deleteUnverifiedUser(ctx, "missing-id"),
      new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND)
    );
  });

  it("reports when an unverified user cannot be deleted", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ userType: "user" }));
    vi.mocked(UserRepo.deleteUnverified).mockResolvedValueOnce(null);

    await expectAppError(
      () => AdminAccountService.deleteUnverifiedUser(ctx, "user-id"),
      new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND)
    );
  });

  it("protects unverified super-admins from deletion by non-super-admins", async () => {
    const adminCtx: Ctx = { requestSource: "admin-app", loggedInUser: { roles: [] } as never };
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ roles: [{ permissions: ["sys:adm:*"] }] as never }));

    await expect(AdminAccountService.deleteUnverifiedUser(adminCtx, "user-id")).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    expect(UserRepo.deleteUnverified).not.toHaveBeenCalled();
  });

  it("scopes admin lists regardless of the supplied user type", async () => {
    const page = { data: [], count: 0, page: 1, limit: 10 };
    vi.mocked(UserRepo.getAll).mockResolvedValueOnce(page);
    await expect(AdminAccountService.getAdmins(ctx, { userType: "user" })).resolves.toEqual({
      data: page,
      message: resp.ADMINS_RETRIEVED,
    });
    expect(UserRepo.getAll).toHaveBeenCalledWith(ctx, { userType: "admin" });
  });

  it("only assigns roles to admins and rejects missing roles", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ userType: "user" }));
    await expect(AdminAccountService.setUserRoles(ctx, "user-id", { roleIds: ["role-id"] })).rejects.toMatchObject({
      errorCode: StatusCodes.BAD_REQUEST,
    });
    expect(RoleService.validateRoleIds).not.toHaveBeenCalled();
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser());
    vi.mocked(RoleService.validateRoleIds).mockRejectedValueOnce(new AppError(StatusCodes.BAD_REQUEST, "Invalid role IDs"));
    await expect(AdminAccountService.setUserRoles(ctx, "user-id", { roleIds: ["role-id"] })).rejects.toMatchObject({
      errorCode: StatusCodes.BAD_REQUEST,
    });
    expect(UserRepo.update).not.toHaveBeenCalled();
  });

  it("updates an admin's roles after validation", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser());
    vi.mocked(RoleService.validateRoleIds).mockResolvedValueOnce({ data: [], message: "Validated" });
    vi.mocked(UserRepo.update).mockResolvedValueOnce(mockUser());
    await expect(AdminAccountService.setUserRoles(ctx, "user-id", { roleIds: ["role-id"] })).resolves.toMatchObject({
      message: resp.USER_ROLES_UPDATED,
    });
    expect(UserRepo.update).toHaveBeenCalledWith(ctx, "user-id", { roles: ["role-id"] });
  });

  it("protects super-admin roles and prevents privilege assignment by ordinary admins", async () => {
    const adminCtx: Ctx = { requestSource: "admin-app", loggedInUser: { roles: [] } as never };
    const privilegedRole = { permissions: ["sys:adm:*"] };
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ roles: [privilegedRole] as never }));
    await expect(AdminAccountService.setUserRoles(adminCtx, "user-id", { roleIds: ["role-id"] })).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser());
    vi.mocked(RoleService.validateRoleIds).mockResolvedValueOnce({ data: [privilegedRole] as never, message: "Validated" });
    await expect(AdminAccountService.setUserRoles(adminCtx, "user-id", { roleIds: ["role-id"] })).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    expect(UserRepo.update).not.toHaveBeenCalled();
  });

  it("prevents non-super admins inviting a super admin", async () => {
    const adminCtx: Ctx = { requestSource: "admin-app", loggedInUser: { roles: [] } as never };
    vi.mocked(UserRepo.getByEmail).mockResolvedValueOnce(null);
    vi.mocked(RoleService.validateRoleIds).mockResolvedValueOnce({
      data: [{ permissions: ["sys:adm:*"] }] as never,
      message: "Validated",
    });
    await expect(
      AdminAccountService.inviteAdmin(adminCtx, { emailAddress: "new@example.com", roleIds: ["role-id"] })
    ).rejects.toMatchObject({ errorCode: StatusCodes.UNAUTHORIZED });
    expect(UserRepo.create).not.toHaveBeenCalled();
  });

  it("suspends and activates both account types while protecting super admins", async () => {
    const adminCtx: Ctx = { requestSource: "admin-app", loggedInUser: { roles: [] } as never };
    for (const userType of ["user", "admin"] as const) {
      vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ userType }));
      vi.mocked(UserRepo.update).mockResolvedValueOnce(mockUser({ userType, isSuspended: true }));
      await AdminAccountService.suspendUser(adminCtx, "user-id");
      expect(UserRepo.update).toHaveBeenLastCalledWith(adminCtx, "user-id", { isSuspended: true });
      vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ userType, isSuspended: true }));
      vi.mocked(UserRepo.update).mockResolvedValueOnce(mockUser({ userType, isSuspended: false }));
      await AdminAccountService.activateUser(adminCtx, "user-id");
      expect(UserRepo.update).toHaveBeenLastCalledWith(adminCtx, "user-id", { isSuspended: false });
    }
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ roles: [{ permissions: ["sys:adm:*"] }] as never }));
    await expect(AdminAccountService.suspendUser(adminCtx, "user-id")).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    const superCtx: Ctx = { requestSource: "admin-app", loggedInUser: { roles: [{ permissions: ["sys:adm:*"] }] } as never };
    vi.mocked(UserRepo.getById).mockResolvedValueOnce(mockUser({ roles: [{ permissions: ["sys:adm:*"] }] as never }));
    vi.mocked(UserRepo.update).mockResolvedValueOnce(mockUser());
    await expect(AdminAccountService.activateUser(superCtx, "user-id")).resolves.toMatchObject({
      message: resp.USER_ACCOUNT_ACTIVATED,
    });
  });
});
