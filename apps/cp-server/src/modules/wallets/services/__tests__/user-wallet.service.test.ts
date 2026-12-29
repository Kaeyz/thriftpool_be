import { CurrencyCode } from "@packages/core/enums";
import type { ClientSession } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Wallet } from "../../db/wallet.model";
import { WalletRepo } from "../../db/wallet.repo";
import { UserWalletService } from "../user-wallet.service";
import type { Ctx } from "@/lib/ctx/ctx.types";

const mocks = vi.hoisted(() => ({ currencies: ["NGN", "USD"] }));
vi.mock("../../common/wallet.const", () => ({ USER_WALLET_CURRENCIES: mocks.currencies }));

const userId = "507f1f77bcf86cd799439011";
const now = new Date("2026-01-15T00:00:00.000Z");
const ctx: Ctx = {
  requestSource: "web-app",
  session: {} as ClientSession,
  loggedInUser: {
    id: userId,
    email: { address: "test@example.com", isVerified: true },
    phoneNumber: { countryCode: "+234", number: "1234567890", isVerified: false },
    userType: "user",
    isSuspended: false,
    roles: [],
    notificationPreference: { inApp: true, push: false, email: true },
    createdAt: 0,
  },
};

describe("UserWalletService.createUserWallet", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mocks.currencies.splice(0, mocks.currencies.length, "NGN", "USD");
  });

  it("creates a zero-balance wallet for the authenticated user", async () => {
    const lookup = vi.spyOn(WalletRepo, "getByUserAndCurrency").mockResolvedValue(null);
    const wallet = new Wallet({
      ref: "WLT-example",
      type: "user",
      user: userId,
      currency: CurrencyCode.USD,
      createdAt: now,
      updatedAt: now,
    });
    const create = vi.spyOn(WalletRepo, "create").mockResolvedValue(wallet);

    const result = await UserWalletService.createUserWallet(ctx, { currency: CurrencyCode.USD });

    expect(lookup).toHaveBeenCalledWith(ctx, userId, CurrencyCode.USD);
    expect(create).toHaveBeenCalledWith(ctx, { type: "user", user: userId, currency: CurrencyCode.USD });
    expect(result).toMatchObject({
      data: { user: userId, type: "user", currency: "USD", balance: "0" },
      message: "User wallet created",
    });
  });

  it("rejects currencies outside the configured allowlist before accessing wallets", async () => {
    mocks.currencies.splice(0, mocks.currencies.length, "NGN");
    const lookup = vi.spyOn(WalletRepo, "getByUserAndCurrency");
    const create = vi.spyOn(WalletRepo, "create");

    await expect(UserWalletService.createUserWallet(ctx, { currency: CurrencyCode.USD })).rejects.toMatchObject({
      message: "Currency is not supported for user wallets",
    });
    expect(lookup).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("allows the same user to create wallets in different supported currencies", async () => {
    const lookup = vi.spyOn(WalletRepo, "getByUserAndCurrency").mockResolvedValue(null);
    const create = vi.spyOn(WalletRepo, "create").mockImplementation(async (_ctx, input) => {
      return new Wallet({ ...input, ref: `WLT-${input.currency}`, createdAt: now, updatedAt: now });
    });

    await UserWalletService.createUserWallet(ctx, { currency: CurrencyCode.NGN });
    await UserWalletService.createUserWallet(ctx, { currency: CurrencyCode.USD });

    expect(lookup).toHaveBeenNthCalledWith(1, ctx, userId, CurrencyCode.NGN);
    expect(lookup).toHaveBeenNthCalledWith(2, ctx, userId, CurrencyCode.USD);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("rejects an existing wallet for the same user and currency", async () => {
    vi.spyOn(WalletRepo, "getByUserAndCurrency").mockResolvedValue(new Wallet());
    const create = vi.spyOn(WalletRepo, "create");

    await expect(UserWalletService.createUserWallet(ctx, { currency: CurrencyCode.NGN })).rejects.toMatchObject({
      message: "User already has a wallet for this currency",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects missing user context", async () => {
    await expect(
      UserWalletService.createUserWallet({ requestSource: "web-app" }, { currency: CurrencyCode.NGN })
    ).rejects.toMatchObject({
      message: "User context is required",
    });
  });
});
