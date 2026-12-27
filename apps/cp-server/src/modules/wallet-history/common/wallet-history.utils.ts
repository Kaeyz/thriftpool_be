import type { WalletHistoryDoc } from "../db/wallet-history.types";
import type { IPWalletHistory } from "./wallet-history.dto";

export class WalletHistoryUtils {
  static sanitize(entry: WalletHistoryDoc): IPWalletHistory {
    const obj = entry.toJSON<Omit<IPWalletHistory, "createdAt">>();
    return { ...obj, createdAt: entry.createdAt.toISOString() };
  }
}
