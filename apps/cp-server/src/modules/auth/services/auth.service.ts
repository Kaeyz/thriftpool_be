import { AppError, StatusCodes } from "@packages/core/res-config";
import type { AdminOnboardingInput, CreateUserInput, LoginInput, ResetPasswordInput } from "../common/auth.dto";
import { AuthUtils, REFRESH_TOKEN_EXPIRY_HOURS } from "../common/auth.utils";
import { getKeys } from "@/config/keys";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { AdminAccountService, UserAccountService, UserService } from "@/modules/users";

// Measured In Hours
const tokenExpiryPeriod = getKeys().appEnv === "prod" ? 0.04 : 1;

export class AuthService {
  static async loginWithPassword(ctx: Ctx, data: LoginInput) {
    const { data: user, message } = await UserService.loginUser(ctx, data);
    const authToken = await AuthUtils.generateUserAuthToken(user, tokenExpiryPeriod);
    const refreshToken = await AuthUtils.generateUserAuthToken(user, REFRESH_TOKEN_EXPIRY_HOURS);
    return { data: { authToken, refreshToken }, message };
  }

  static async refreshAuthToken(ctx: Ctx, refreshToken: string) {
    if (!refreshToken) throw new AppError(StatusCodes.BAD_REQUEST, "Invalid token");
    const { err, jwt_payload } = await AuthUtils.verifyUserToken(refreshToken);
    if (err || !jwt_payload?.id) throw new AppError(StatusCodes.BAD_REQUEST, "Invalid token");
    const { data: user } = await UserService.getUserById(ctx, jwt_payload.id);
    if (!user || user.isSuspended) throw new AppError(StatusCodes.BAD_REQUEST, "Invalid token");
    const authToken = await AuthUtils.generateUserAuthToken(user, tokenExpiryPeriod);
    const renewedRefreshToken = await AuthUtils.generateUserAuthToken(user, REFRESH_TOKEN_EXPIRY_HOURS);
    return { data: { authToken, refreshToken: renewedRefreshToken }, message: "Auth token refreshed" };
  }
  static async registerUser(ctx: Ctx, newUser: CreateUserInput) {
    return UserAccountService.createUser(ctx, newUser);
  }
  static async adminOnboarding(ctx: Ctx, userData: AdminOnboardingInput) {
    return AdminAccountService.tokenOnboarding(ctx, userData);
  }
  static async initiateForgot(ctx: Ctx, emailAddress: string) {
    return UserService.initiateForgot(ctx, emailAddress);
  }

  static async setPassword(ctx: Ctx, resetData: ResetPasswordInput) {
    return UserService.resetPassword(ctx, resetData);
  }

  static async verifyToken(ctx: Ctx, token: string) {
    const { data } = await UserService.verifyToken(ctx, token);
    return { data: { isValid: data.isValid }, message: "Account verified" };
  }
}
