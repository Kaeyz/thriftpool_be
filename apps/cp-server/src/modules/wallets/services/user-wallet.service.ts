import { AppError, StatusCodes } from "@packages/core/res-config";
import { USER_WALLET_CURRENCIES } from "../common/wallet.const";
import type { WalletInput } from "../common/wallet.dto";
import * as resp from "../common/wallet.res";
import { WalletUtils } from "../common/wallet.utils";
import { WalletRepo } from "../db/wallet.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class UserWalletService {
  static async createUserWallet(ctx: Ctx, input: WalletInput) {
    const userId = ctx.loggedInUser?.id;
    if (!userId) throw new AppError(StatusCodes.UNAUTHENTICATED, resp.USER_CONTEXT_REQUIRED);
    if (!USER_WALLET_CURRENCIES.includes(input.currency)) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.USER_WALLET_CURRENCY_NOT_SUPPORTED);
    }

    const existing = await WalletRepo.getByUserAndCurrency(ctx, userId, input.currency);
    if (existing) throw new AppError(StatusCodes.BAD_REQUEST, resp.USER_WALLET_EXISTS);

    const wallet = await WalletRepo.create(ctx, { type: "user", user: userId, currency: input.currency });
    return { data: WalletUtils.sanitize(wallet), message: resp.USER_WALLET_CREATED };
  }
}
