import { CurrencyCode } from "@packages/core/enums";
import { mongo, type ClientSession } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Wallet } from "../../db/wallet.model";
import { WalletRepo } from "../../db/wallet.repo";
import { CommunityWalletService } from "../community-wallet.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { ISCommunitySchema } from "@/modules/communities/zod/community.zod";

const communityId = "507f1f77bcf86cd799439011";
const now = new Date("2026-01-15T00:00:00.000Z");
const community = ISCommunitySchema.parse({
  id: communityId,
  key: "community",
  name: "Community",
  description: "Description",
  isSuspended: false,
  visibility: "private",
  planType: "free",
  settings: { supportedCurrencies: ["NGN", "USD"] },
  createdAt: 0,
});
const ctx: Ctx = { requestSource: "web-app", community, session: {} as ClientSession };
const input = { currency: CurrencyCode.NGN };

describe("CommunityWalletService.createCommunityWallet", () => {
  beforeEach(() => {
    vi.spyOn(WalletRepo, "getAll").mockResolvedValue({ data: [], count: 0, page: 1, limit: 1 });
  });

  afterEach(() => vi.restoreAllMocks());

  it("creates a zero-balance wallet belonging to the current community", async () => {
    const lookup = vi.spyOn(WalletRepo, "getByCommunityAndCurrency").mockResolvedValue(null);
    const wallet = new Wallet({
      type: "community",
      community: communityId,
      currency: input.currency,
      ref: "WLT-example",
      createdAt: now,
      updatedAt: now,
    });
    const create = vi.spyOn(WalletRepo, "create").mockResolvedValue(wallet);

    const result = await CommunityWalletService.createCommunityWallet(ctx, input);

    expect(lookup).toHaveBeenCalledWith(ctx, communityId, input.currency);
    expect(WalletRepo.getAll).toHaveBeenCalledWith(ctx, { type: "community", communityId, limit: 1 });
    expect(create).toHaveBeenCalledWith(ctx, { type: "community", community: communityId, currency: input.currency });
    expect(result).toMatchObject({
      data: { community: communityId, type: "community", currency: "NGN", balance: "0", kyc: { isVerified: false } },
      message: "Community wallet created",
    });
  });

  it("rejects a missing community or an unsupported currency without creating a wallet", async () => {
    const create = vi.spyOn(WalletRepo, "create");
    const lookup = vi.spyOn(WalletRepo, "getByCommunityAndCurrency");

    await expect(CommunityWalletService.createCommunityWallet({ requestSource: "web-app" }, input)).rejects.toMatchObject({
      message: "Community context is required",
    });
    await expect(CommunityWalletService.createCommunityWallet(ctx, { currency: CurrencyCode.EUR })).rejects.toMatchObject({
      message: "Currency is not supported by this community",
    });
    expect(lookup).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects an existing community wallet", async () => {
    vi.spyOn(WalletRepo, "getByCommunityAndCurrency").mockResolvedValue(new Wallet());
    const create = vi.spyOn(WalletRepo, "create");

    await expect(CommunityWalletService.createCommunityWallet(ctx, input)).rejects.toMatchObject({
      errorCode: 400,
      message: "Community already has a wallet for this currency",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("limits free communities to one wallet across currencies", async () => {
    vi.spyOn(WalletRepo, "getByCommunityAndCurrency").mockResolvedValue(null);
    vi.mocked(WalletRepo.getAll).mockResolvedValue({ data: [], count: 1, page: 1, limit: 1 });
    const create = vi.spyOn(WalletRepo, "create");

    await expect(CommunityWalletService.createCommunityWallet(ctx, { currency: CurrencyCode.USD })).rejects.toMatchObject({
      message: "Plan limit reached for noOfWallets",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("uses the paid subscription's wallet limit", async () => {
    const paidCommunity = ISCommunitySchema.parse({
      ...community,
      planType: "paid",
      activeSubscription: {
        id: "subscription-id",
        community: communityId,
        pricingPlan: {
          id: "plan-id",
          name: "Paid",
          key: "paid",
          description: "Paid plan",
          type: "general",
          isDefaultPlan: false,
          features: { noOfWallets: 2 },
          defaultDurationInMonths: 1,
          priceOptions: { NGN: 1, USD: 1, EUR: 1, GBP: 1 },
        },
        currency: "NGN",
        monthlyPrice: 1,
        durationMonths: 1,
        startDate: "2026-01-01",
        endDate: "2026-02-01",
        status: "active",
        planFeatures: { noOfWallets: 2 },
        autoRenew: false,
      },
    });
    const paidCtx: Ctx = { ...ctx, community: paidCommunity };
    vi.spyOn(WalletRepo, "getByCommunityAndCurrency").mockResolvedValue(null);
    vi.mocked(WalletRepo.getAll).mockResolvedValue({ data: [], count: 1, page: 1, limit: 1 });
    const wallet = new Wallet({
      type: "community",
      community: communityId,
      currency: CurrencyCode.USD,
      ref: "WLT-paid",
      createdAt: now,
      updatedAt: now,
    });
    const create = vi.spyOn(WalletRepo, "create").mockResolvedValue(wallet);

    await CommunityWalletService.createCommunityWallet(paidCtx, { currency: CurrencyCode.USD });
    expect(create).toHaveBeenCalledOnce();

    vi.mocked(WalletRepo.getAll).mockResolvedValue({ data: [], count: 2, page: 1, limit: 1 });
    await expect(CommunityWalletService.createCommunityWallet(paidCtx, { currency: CurrencyCode.USD })).rejects.toMatchObject({
      message: "Plan limit reached for noOfWallets",
    });
    expect(create).toHaveBeenCalledOnce();
  });

  it("propagates database failures", async () => {
    vi.spyOn(WalletRepo, "getByCommunityAndCurrency").mockResolvedValue(null);
    const failure = new mongo.MongoServerError({ message: "duplicate", code: 11000, keyPattern: { community: 1, currency: 1 } });
    vi.spyOn(WalletRepo, "create").mockRejectedValue(failure);

    await expect(CommunityWalletService.createCommunityWallet(ctx, input)).rejects.toBe(failure);
  });
});
