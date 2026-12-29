import { CurrencyCodeSchema } from "@packages/core/zod-schemas";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Wallet } from "../../db/wallet.model";
import { WalletRepo } from "../../db/wallet.repo";
import { PlatformWalletService } from "../platform-wallet.service";
import type { Ctx } from "@/lib/ctx/ctx.types";

const ctx: Ctx = { requestSource: "system" };

describe("PlatformWalletService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("ensures a platform wallet for every supported currency", async () => {
    const now = new Date("2026-01-15T00:00:00.000Z");
    const ensure = vi.spyOn(WalletRepo, "ensurePlatformWallet").mockImplementation(async (_ctx, currency) => {
      return new Wallet({ ref: `WLT-${currency}`, type: "platform", currency, createdAt: now, updatedAt: now });
    });

    const result = await PlatformWalletService.initializePlatformWallets(ctx);

    expect(ensure.mock.calls.map(([, currency]) => currency)).toEqual(CurrencyCodeSchema.options);
    expect(ensure.mock.calls.every(([callCtx]) => callCtx === ctx)).toBe(true);
    expect(result.data.map((wallet) => wallet.currency)).toEqual(CurrencyCodeSchema.options);
  });

  it("surfaces a missing wallet instead of reporting success", async () => {
    vi.spyOn(WalletRepo, "ensurePlatformWallet").mockResolvedValue(null);

    await expect(PlatformWalletService.initializePlatformWallets(ctx)).rejects.toThrow("Failed to initialize platform wallet");
  });
});
