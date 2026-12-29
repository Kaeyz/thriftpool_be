import { CurrencyCode } from "@packages/core/enums";
import type { ClientSession } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Wallet } from "../wallet.model";
import { WalletRepo } from "../wallet.repo";
import type { WalletDoc } from "../wallet.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

const userId = "507f1f77bcf86cd799439011";
const now = new Date("2026-01-15T00:00:00.000Z");
const session = {} as ClientSession;
const ctx: Ctx = { requestSource: "system", session };

describe("WalletRepo", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a wallet with a zero balance in the given session", async () => {
    const save = vi.spyOn(Wallet.prototype, "save").mockReturnThis();
    const input = { type: "user" as const, user: userId, currency: CurrencyCode.NGN };

    const wallet = await WalletRepo.create(ctx, input);

    expect(wallet.balance).toBe(0n);
    expect(wallet.ref).toMatch(/^WLT-[0-9a-f-]{36}$/);
    expect(wallet.user?.toString()).toBe(userId);
    expect(save).toHaveBeenCalledWith({ session });
  });

  it("generates a distinct reference for each wallet", async () => {
    vi.spyOn(Wallet.prototype, "save").mockReturnThis();

    const first = await WalletRepo.create(ctx, { type: "platform", currency: CurrencyCode.NGN });
    const second = await WalletRepo.create(ctx, { type: "platform", currency: CurrencyCode.USD });
    expect(first.ref).not.toBe(second.ref);
  });

  it("upserts platform wallets without changing existing balances or timestamps", async () => {
    const upsert = vi.spyOn(Wallet, "findOneAndUpdate").mockReturnValue(Promise.resolve(null) as never);

    await WalletRepo.ensurePlatformWallet(ctx, CurrencyCode.NGN);

    expect(upsert).toHaveBeenCalledWith(
      { type: "platform", currency: CurrencyCode.NGN },
      { $setOnInsert: { ref: expect.stringMatching(/^WLT-/), createdAt: expect.any(Date), updatedAt: expect.any(Date) } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false, session }
    );
  });

  it("looks up a community wallet by currency using the session", async () => {
    const find = vi.spyOn(Wallet, "findOne").mockReturnValue(Promise.resolve(null) as never);

    await WalletRepo.getByCommunityAndCurrency(ctx, userId, CurrencyCode.NGN);

    expect(find).toHaveBeenCalledWith({ type: "community", community: userId, currency: CurrencyCode.NGN }, {}, { session });
  });

  it("looks up a user wallet by currency using the session", async () => {
    const find = vi.spyOn(Wallet, "findOne").mockReturnValue(Promise.resolve(null) as never);

    await WalletRepo.getByUserAndCurrency(ctx, userId, CurrencyCode.USD);

    expect(find).toHaveBeenCalledWith({ type: "user", user: userId, currency: CurrencyCode.USD }, {}, { session });
  });

  it("lists filtered wallets using the session and returns serialized minor units", async () => {
    const wallet = new Wallet({
      ref: "WLT-test",
      type: "user",
      user: userId,
      currency: CurrencyCode.NGN,
      balance: 9007199254740993n,
      createdAt: now,
      updatedAt: now,
    });
    const dataQuery = Object.assign(Promise.resolve([wallet]), {
      select: vi.fn(),
      skip: vi.fn(),
      limit: vi.fn(),
      sort: vi.fn(),
      transform: vi.fn(),
    });
    dataQuery.select.mockReturnValue(dataQuery);
    dataQuery.skip.mockReturnValue(dataQuery);
    dataQuery.limit.mockReturnValue(dataQuery);
    dataQuery.sort.mockReturnValue(dataQuery);
    dataQuery.transform.mockImplementation((transform: (wallets: WalletDoc[]) => unknown) => dataQuery.then(transform));
    const find = vi.spyOn(Wallet, "find").mockReturnValue(dataQuery as never);
    const count = vi.spyOn(Wallet, "countDocuments").mockReturnValue(Promise.resolve(1) as never);

    const result = await WalletRepo.getAll(ctx, {
      userId,
      type: "user",
      currency: CurrencyCode.NGN,
      ref: "WLT-test",
      search: "a.b",
      page: 2,
      limit: 3,
      sortKey: "currency",
      sortDir: "asc",
    });

    const pattern = /\x61\.b/i;
    const filter = {
      type: "user",
      user: userId,
      currency: CurrencyCode.NGN,
      ref: "WLT-test",
      $or: [{ ref: pattern }, { "kyc.data.value": pattern }],
    };
    expect(find).toHaveBeenCalledWith(filter, null, { session });
    expect(count).toHaveBeenCalledWith(filter, { session });
    expect(dataQuery.skip).toHaveBeenCalledWith(3);
    expect(dataQuery.sort).toHaveBeenCalledWith({ currency: 1 });
    expect(result).toMatchObject({
      data: [{ user: userId, balance: "9007199254740993", createdAt: now.toISOString() }],
      count: 1,
      page: 2,
      limit: 3,
    });
  });

  it.each([
    ["without", undefined],
    ["with", session],
  ] as const)("runs the count query concurrently %s a session", async (_label, currentSession) => {
    let resolveData!: (wallets: WalletDoc[]) => void;
    const data = new Promise<WalletDoc[]>((resolve) => {
      resolveData = resolve;
    });
    const dataQuery = { select: vi.fn(), skip: vi.fn(), limit: vi.fn(), sort: vi.fn(), transform: vi.fn().mockReturnValue(data) };
    dataQuery.select.mockReturnValue(dataQuery);
    dataQuery.skip.mockReturnValue(dataQuery);
    dataQuery.limit.mockReturnValue(dataQuery);
    dataQuery.sort.mockReturnValue(dataQuery);
    const countStarted = vi.fn();
    const countQuery = { then: (resolve: (count: number) => void) => Promise.resolve().then(() => resolve(countStarted() ?? 0)) };
    vi.spyOn(Wallet, "find").mockReturnValue(dataQuery as never);
    vi.spyOn(Wallet, "countDocuments").mockReturnValue(countQuery as never);

    const result = WalletRepo.getAll({ requestSource: "system", session: currentSession }, {});
    await new Promise<void>((resolve) => setImmediate(resolve));
    const startedBeforeData = countStarted.mock.calls.length > 0;
    resolveData([]);
    await result;

    expect(startedBeforeData).toBe(true);
    expect(countStarted).toHaveBeenCalledOnce();
  });

  it("updates only wallet metadata with validation in the session", async () => {
    const update = vi.spyOn(Wallet, "findByIdAndUpdate").mockReturnValue(Promise.resolve(null) as never);
    const data = { status: "frozen" as const, balance: 100n };

    await expect(WalletRepo.update(ctx, userId, data)).resolves.toBeNull();
    expect(update).toHaveBeenCalledWith(userId, { status: "frozen" }, { new: true, runValidators: true, session });
  });
});
