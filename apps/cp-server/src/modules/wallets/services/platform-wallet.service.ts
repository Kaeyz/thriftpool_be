import { AppError, StatusCodes } from "@packages/core/res-config";
import { CurrencyCodeSchema } from "@packages/core/zod-schemas";
import { WalletUtils } from "../common/wallet.utils";
import { WalletRepo } from "../db/wallet.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class PlatformWalletService {
  static async initializePlatformWallets(ctx: Ctx) {
    const wallets = [];
    for (const currency of CurrencyCodeSchema.options) {
      const wallet = await WalletRepo.ensurePlatformWallet(ctx, currency);
      if (!wallet) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, `Failed to initialize platform wallet for ${currency}`);
      wallets.push(WalletUtils.sanitize(wallet));
    }

    return { data: wallets, message: "Platform wallets initialized" };
  }
}
