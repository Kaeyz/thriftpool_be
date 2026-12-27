import type { WalletDoc } from "../db/wallet.types";
import type { IPWallet } from "./wallet.dto";

export class WalletUtils {
  static sanitize(wallet: WalletDoc): IPWallet {
    const obj = wallet.toJSON<Omit<IPWallet, "createdAt" | "updatedAt">>();
    return {
      ...obj,
      createdAt: wallet.createdAt.toISOString(),
      updatedAt: wallet.updatedAt.toISOString(),
    };
  }
}
