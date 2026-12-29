import { AppError, StatusCodes } from "@packages/core/res-config";
import type { WalletInput } from "../common/wallet.dto";
import * as resp from "../common/wallet.res";
import { WalletUtils } from "../common/wallet.utils";
import { WalletRepo } from "../db/wallet.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { assertPlanLimit } from "@/lib/helpers/subscription-limits";

export class CommunityWalletService {
  static async createCommunityWallet(ctx: Ctx, input: WalletInput) {
    const community = ctx.community;
    if (!community?.id) throw new AppError(StatusCodes.BAD_REQUEST, resp.COMMUNITY_CONTEXT_REQUIRED);
    if (!community.settings.supportedCurrencies.includes(input.currency)) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.COMMUNITY_WALLET_CURRENCY_NOT_SUPPORTED);
    }

    const existing = await WalletRepo.getByCommunityAndCurrency(ctx, community.id, input.currency);
    if (existing) throw new AppError(StatusCodes.BAD_REQUEST, resp.COMMUNITY_WALLET_EXISTS);
    const { count } = await WalletRepo.getAll(ctx, { type: "community", communityId: community.id, limit: 1 });
    assertPlanLimit(ctx, "noOfWallets", count);

    const wallet = await WalletRepo.create(ctx, { type: "community", community: community.id, currency: input.currency });
    return { data: WalletUtils.sanitize(wallet), message: resp.COMMUNITY_WALLET_CREATED };
  }
}
