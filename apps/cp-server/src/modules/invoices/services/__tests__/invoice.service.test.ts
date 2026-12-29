import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCommunityPoolIds: vi.fn(), getAll: vi.fn(), getByIdInPools: vi.fn() }));
vi.mock("../../db/repo/invoice.repo", () => ({
  InvoiceRepo: { getAll: mocks.getAll, getByIdInPools: mocks.getByIdInPools },
}));
vi.mock("@/modules/pools", () => ({
  PoolService: { getCommunityPoolIds: mocks.getCommunityPoolIds },
}));

import { InvoiceService } from "../invoice.service";

describe("invoice service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCommunityPoolIds.mockResolvedValue({ data: ["community-pool"] });
    mocks.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });
  });

  it("scopes invoice lists to the current community regardless of supplied pool IDs", async () => {
    const ctx = {} as never;
    await InvoiceService.getInvoices(ctx, { page: 1, limit: 10, poolIds: ["other-pool"] });
    expect(mocks.getAll).toHaveBeenCalledWith(ctx, { page: 1, limit: 10, poolIds: ["community-pool"] });
  });

  it("scopes personal invoice lists to the current member", async () => {
    const ctx = { communityMember: { id: "current-member" } } as never;
    await InvoiceService.getMyInvoices(ctx, { page: 1, limit: 10, memberId: "other-member" });
    expect(mocks.getAll).toHaveBeenCalledWith(ctx, {
      page: 1,
      limit: 10,
      poolIds: ["community-pool"],
      memberId: "current-member",
    });
  });

  it("does not list personal invoices without a community member", async () => {
    await expect(InvoiceService.getMyInvoices({} as never, { page: 1, limit: 10 })).rejects.toThrow("Community member required");
    expect(mocks.getAll).not.toHaveBeenCalled();
  });

  it("uses the current community pool IDs for single invoice lookup", async () => {
    const ctx = {} as never;
    mocks.getByIdInPools.mockResolvedValue(null);
    const result = await InvoiceService.getInvoice(ctx, "invoice-1");
    expect(mocks.getByIdInPools).toHaveBeenCalledWith(ctx, "invoice-1", ["community-pool"]);
    expect(result.data).toBeNull();
  });
});
