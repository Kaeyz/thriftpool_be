import { AppError, StatusCodes } from "@packages/core/res-config";
import { generateTokenAndExpiry } from "@packages/core/token";
import type { AdminInviteInput, GetUsersQuery, SetRoleInput } from "../common/user.dto";
import * as resp from "../common/user.res";
import { UserRepo } from "../db/user.repo";
import type { UserDoc } from "../db/user.types";
import { UserTypeSchema } from "../zod/user.zod";
import { UserUtils } from "./user.utils";
import { SUPER_ADMIN_EMAIL } from "@/config/admin";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { adminEmailService } from "@/lib/helpers/email";
import { validateIsSuperAdmin } from "@/lib/permissions/admin-portal";
import type { AdminOnboardingInput } from "@/modules/auth/common/auth.dto";
import { AdminRoleService, RoleService } from "@/modules/roles";

export class AdminAccountService {
  static async tokenOnboarding(ctx: Ctx, userData: AdminOnboardingInput) {
    const user = await UserRepo.getByToken(ctx, userData.token);
    if (!user) throw new AppError(StatusCodes.BAD_REQUEST, resp.INVALID_TOKEN);
    const updatedUser = await UserRepo.update(ctx, user.id, {
      firstName: userData.firstName,
      lastName: userData.lastName,
      email: { address: user.email.address, isVerified: true },
    });
    if (!updatedUser) throw new AppError(StatusCodes.BAD_REQUEST, resp.USER_NOT_FOUND);

    return { data: UserUtils.sanitize(updatedUser), message: resp.ONBOARDING_SUCCESSFUL };
  }

  private static async sendInvitation(user: UserDoc): Promise<void> {
    const token = user.token?.value;
    if (!token) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Admin invitation token is missing");

    const result = await adminEmailService.send("welcomeEmail", user.email.address, {
      name: user.firstName || "there",
      token,
    });
    if (result.status === "failed") {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Failed to send admin invitation");
    }
  }

  static async createSuperAdmin(ctx: Ctx = { requestSource: "system" }) {
    const existingUser = await UserRepo.getByEmail(ctx, SUPER_ADMIN_EMAIL);
    if (existingUser) {
      if (existingUser.userType !== UserTypeSchema.enum.admin) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.WRONG_USER_TYPE);
      }
      return { data: UserUtils.sanitize(existingUser), message: resp.USER_CREATED };
    }

    const { data: defaultRole } = await AdminRoleService.getDefaultAdminRole(ctx);
    const user = await UserRepo.create(ctx, {
      email: { address: SUPER_ADMIN_EMAIL, isVerified: false },
      roles: [defaultRole.id],
      token: generateTokenAndExpiry(6, 72),
      userType: UserTypeSchema.enum.admin,
    });

    await this.sendInvitation(user);
    return { data: UserUtils.sanitize(user), message: resp.INVITE_SENT };
  }

  static async inviteAdmin(ctx: Ctx, newUser: AdminInviteInput) {
    const existingUser = await UserRepo.getByEmail(ctx, newUser.emailAddress);
    if (existingUser) throw new AppError(StatusCodes.BAD_REQUEST, resp.USER_WITH_EMAIL_EXIST);

    const { data: roles } = await RoleService.validateRoleIds(ctx, newUser.roleIds);
    validateIsSuperAdmin(ctx, roles);

    const user = await UserRepo.create(ctx, {
      email: { address: newUser.emailAddress, isVerified: false },
      roles: newUser.roleIds,
      token: generateTokenAndExpiry(6, 72),
      userType: UserTypeSchema.enum.admin,
    });

    await this.sendInvitation(user);
    return { data: UserUtils.sanitize(user), message: resp.INVITE_SENT };
  }

  static async resendAdminInvite(ctx: Ctx, userId: string) {
    let user = await UserRepo.getById(ctx, userId);
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);
    if (user.userType !== UserTypeSchema.enum.admin) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.WRONG_USER_TYPE);
    }
    validateIsSuperAdmin(ctx, user.roles);
    if (user.password) throw new AppError(StatusCodes.BAD_REQUEST, resp.USER_INVITE_ALREADY_ACCEPTED);

    user = await UserRepo.update(ctx, userId, { token: generateTokenAndExpiry(6, 72) });
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);

    await this.sendInvitation(user);
    return { data: UserUtils.sanitize(user), message: resp.INVITE_SENT };
  }

  static async deleteUnverifiedUser(ctx: Ctx, userId: string) {
    const user = await UserRepo.getById(ctx, userId);
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);
    if (user.email.isVerified) throw new AppError(StatusCodes.BAD_REQUEST, resp.USER_ACCOUNT_ALREADY_VERIFIED);
    if (user.userType === UserTypeSchema.enum.admin) validateIsSuperAdmin(ctx, user.roles);

    const deletedUser = await UserRepo.deleteUnverified(ctx, userId);
    if (!deletedUser) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);

    return { data: null, message: resp.USER_DELETED };
  }

  static async getAdmins(ctx: Ctx, query: GetUsersQuery) {
    const data = await UserRepo.getAll(ctx, { ...query, userType: UserTypeSchema.enum.admin });
    return { data, message: resp.ADMINS_RETRIEVED };
  }

  static async setUserRoles(ctx: Ctx, userId: string, input: SetRoleInput) {
    const user = await UserRepo.getById(ctx, userId);
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);
    if (user.userType !== UserTypeSchema.enum.admin) throw new AppError(StatusCodes.BAD_REQUEST, resp.WRONG_USER_TYPE);
    validateIsSuperAdmin(ctx, user.roles);
    const { data: roles } = await RoleService.validateRoleIds(ctx, input.roleIds);
    validateIsSuperAdmin(ctx, roles);
    const updatedUser = await UserRepo.update(ctx, userId, { roles: input.roleIds });
    if (!updatedUser) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);
    return { data: UserUtils.sanitize(updatedUser), message: resp.USER_ROLES_UPDATED };
  }

  private static async setSuspended(ctx: Ctx, userId: string, isSuspended: boolean) {
    const user = await UserRepo.getById(ctx, userId);
    if (!user) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);
    if (user.userType === UserTypeSchema.enum.admin) validateIsSuperAdmin(ctx, user.roles);
    const updatedUser = await UserRepo.update(ctx, userId, { isSuspended });
    if (!updatedUser) throw new AppError(StatusCodes.NOT_FOUND, resp.USER_NOT_FOUND);
    return {
      data: UserUtils.sanitize(updatedUser),
      message: isSuspended ? resp.USER_ACCOUNT_SUSPENDED : resp.USER_ACCOUNT_ACTIVATED,
    };
  }

  static async suspendUser(ctx: Ctx, userId: string) {
    return this.setSuspended(ctx, userId, true);
  }

  static async activateUser(ctx: Ctx, userId: string) {
    return this.setSuspended(ctx, userId, false);
  }
}
