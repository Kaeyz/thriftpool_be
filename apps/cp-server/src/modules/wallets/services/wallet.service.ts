import type { GetWalletQuery } from "../common/wallet.dto";
import { WALLETS_RETRIEVED } from "../common/wallet.res";
import { WalletRepo } from "../db/wallet.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class WalletService {
  static async getWallets(ctx: Ctx, query: GetWalletQuery) {
    const data = await WalletRepo.getAll(ctx, query);
    return { data, message: WALLETS_RETRIEVED };
  }
}
