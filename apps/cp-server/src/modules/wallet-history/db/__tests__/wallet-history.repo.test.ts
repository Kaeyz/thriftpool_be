import type { ClientSession } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WalletHistory } from "../wallet-history.model";
import { WalletHistoryRepo } from "../wallet-history.repo";
import type { WalletHistoryDoc } from "../wallet-history.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

const walletId = "507f1f77bcf86cd799439011";
const now = new Date("2026-01-15T00:00:00.000Z");
const session = {} as ClientSession;
const ctx: Ctx = { requestSource: "system", session };
const input = {
  wallet: walletId,
  type: "credit" as const,
  amount: 9007199254740993n,
  balanceAfter: 9007199254740993n,
  reason: "Deposit",
  reference: "deposit-1",
};

describe("WalletHistoryRepo", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a history record using the session", async () => {
    const save = vi.spyOn(WalletHistory.prototype, "save").mockReturnThis();

    const entry = await WalletHistoryRepo.create(ctx, input);

    expect(entry.amount).toBe(input.amount);
    expect(save).toHaveBeenCalledWith({ session });
  });

  it("scopes lists to a wallet and serializes amounts without losing precision", async () => {
    const entry = new WalletHistory({ ...input, createdAt: now });
    const dataQuery = Object.assign(Promise.resolve([entry]), {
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
    dataQuery.transform.mockImplementation((transform: (entries: WalletHistoryDoc[]) => unknown) => dataQuery.then(transform));
    const find = vi.spyOn(WalletHistory, "find").mockReturnValue(dataQuery as never);
    const count = vi.spyOn(WalletHistory, "countDocuments").mockReturnValue(Promise.resolve(1) as never);

    const result = await WalletHistoryRepo.getAll(ctx, { walletId, type: "credit", reference: "deposit-1", page: 1, limit: 5 });

    const filter = { wallet: walletId, type: "credit", reference: "deposit-1" };
    expect(find).toHaveBeenCalledWith(filter, null, { session });
    expect(count).toHaveBeenCalledWith(filter, { session });
    expect(result).toMatchObject({
      data: [{ wallet: walletId, amount: "9007199254740993", balanceAfter: "9007199254740993", createdAt: now.toISOString() }],
      count: 1,
      page: 1,
      limit: 5,
    });
    expect(result.data[0]).toEqual({
      id: entry.id,
      ...input,
      wallet: walletId,
      amount: "9007199254740993",
      balanceAfter: "9007199254740993",
      createdAt: now.toISOString(),
    });
  });

  it.each([
    ["without", undefined, true],
    ["with", session, false],
  ] as const)(
    "runs the count query at the appropriate time %s a session",
    async (_label, currentSession, countStartsImmediately) => {
      let resolveData!: (entries: WalletHistoryDoc[]) => void;
      const data = new Promise<WalletHistoryDoc[]>((resolve) => {
        resolveData = resolve;
      });
      const dataQuery = {
        select: vi.fn(),
        skip: vi.fn(),
        limit: vi.fn(),
        sort: vi.fn(),
        transform: vi.fn().mockReturnValue(data),
      };
      dataQuery.select.mockReturnValue(dataQuery);
      dataQuery.skip.mockReturnValue(dataQuery);
      dataQuery.limit.mockReturnValue(dataQuery);
      dataQuery.sort.mockReturnValue(dataQuery);
      const countStarted = vi.fn();
      const countQuery = {
        then: (resolve: (count: number) => void) => Promise.resolve().then(() => resolve(countStarted() ?? 0)),
      };
      vi.spyOn(WalletHistory, "find").mockReturnValue(dataQuery as never);
      vi.spyOn(WalletHistory, "countDocuments").mockReturnValue(countQuery as never);

      const result = WalletHistoryRepo.getAll({ requestSource: "system", session: currentSession }, { walletId });
      await new Promise<void>((resolve) => setImmediate(resolve));
      const startedBeforeData = countStarted.mock.calls.length > 0;
      resolveData([]);
      await result;

      expect(startedBeforeData).toBe(countStartsImmediately);
      expect(countStarted).toHaveBeenCalledOnce();
    }
  );

  it("rejects an empty wallet scope rather than querying all histories", async () => {
    const find = vi.spyOn(WalletHistory, "find");

    await expect(WalletHistoryRepo.getAll(ctx, { walletId: "" })).rejects.toThrow("Wallet ID is required");
    expect(find).not.toHaveBeenCalled();
  });
});
