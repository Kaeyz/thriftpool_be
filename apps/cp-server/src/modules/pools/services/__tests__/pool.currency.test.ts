import { AccountType, CurrencyCode } from "@packages/core/enums";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PoolInput } from "../../common/pool.dto";
import { PoolSlotRepo } from "../../db/repo/pool-slot.repo";
import { PoolRepo } from "../../db/repo/pool.repo";
import { PoolService } from "../pool.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { ISCommunitySchema } from "@/modules/communities/zod/community.zod";

vi.mock("../../db/repo/pool.repo", () => ({
  PoolRepo: { getAll: vi.fn(), create: vi.fn(), getById: vi.fn(), update: vi.fn() },
}));
vi.mock("../../db/repo/pool-slot.repo", () => ({ PoolSlotRepo: { getAll: vi.fn() } }));
vi.mock("@/modules/community-members", () => ({ CommunityMemberService: {} }));
vi.mock("@/modules/invoices", () => ({ PoolInvoiceService: {} }));

const community = ISCommunitySchema.parse({
  id: "community-id",
  key: "community",
  name: "Community",
  description: "Description",
  isSuspended: false,
  visibility: "private",
  planType: "free",
  settings: { supportedCurrencies: ["NGN", "USD"] },
  createdAt: 0,
});
const ctx: Ctx = { requestSource: "web-app", community };
const input: PoolInput = {
  name: "Pool",
  description: "Description",
  amount: 100,
  currencyCode: CurrencyCode.NGN,
  noOfSlot: 2,
  paymentInterval: "monthly",
  paymentMode: "direct_payment",
  paymentDeadline: { value: 1, unit: "day" },
};

describe("pool currency", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(PoolRepo.getAll).mockResolvedValue({ data: [], count: 0, page: 1, limit: 1 });
    vi.mocked(PoolRepo.create).mockResolvedValue({ toJSON: () => ({ id: "pool-id" }) } as never);
  });

  it.each([CurrencyCode.NGN, CurrencyCode.USD])("allows a supported %s pool", async (currencyCode) => {
    await PoolService.createPool(ctx, { ...input, currencyCode });
    expect(PoolRepo.create).toHaveBeenCalledWith(ctx, expect.objectContaining({ currencyCode }));
  });

  it("rejects an unsupported currency before creating a pool", async () => {
    await expect(PoolService.createPool(ctx, { ...input, currencyCode: CurrencyCode.EUR })).rejects.toThrow(
      "Currency is not supported by this community"
    );
    expect(PoolRepo.create).not.toHaveBeenCalled();
  });

  it("rejects changing an existing pool's currency", async () => {
    vi.mocked(PoolRepo.getById).mockResolvedValue({ status: "initiated", currencyCode: CurrencyCode.NGN } as never);

    await expect(PoolService.updatePool(ctx, "pool-id", { ...input, currencyCode: CurrencyCode.USD })).rejects.toThrow(
      "Pool currency cannot be changed"
    );
    expect(PoolRepo.update).not.toHaveBeenCalled();
  });

  it("allows updating a pool that retains a currency no longer supported", async () => {
    vi.mocked(PoolRepo.getById).mockResolvedValue({ status: "initiated", currencyCode: CurrencyCode.EUR } as never);
    vi.mocked(PoolRepo.update).mockResolvedValue({ toJSON: () => ({ id: "pool-id" }) } as never);

    await PoolService.updatePool(ctx, "pool-id", { ...input, currencyCode: CurrencyCode.EUR });
    expect(PoolRepo.update).toHaveBeenCalledWith(
      ctx,
      "pool-id",
      expect.not.objectContaining({ currencyCode: expect.anything() })
    );
  });

  it("rejects changing the pool account to the pool owner's slot account", async () => {
    vi.mocked(PoolRepo.getById).mockResolvedValue({
      status: "initiated",
      currencyCode: CurrencyCode.NGN,
      paymentMode: "direct_payment",
      noOfSlots: 2,
      poolMembers: [{ role: "owner", member: { id: "owner-member" } }],
    } as never);
    vi.mocked(PoolSlotRepo.getAll).mockResolvedValue({
      data: [
        {
          slotOwner: { member: { id: "owner-member" } },
          paymentInfo: { bankAccount: { id: "shared-bank-account" } },
        },
      ],
      count: 1,
      page: 1,
      limit: 2,
    } as never);

    await expect(
      PoolService.updatePool(ctx, "pool-id", {
        ...input,
        paymentMode: "via_pool_account",
        poolAccountType: AccountType.BankAccount,
        poolBankAccountId: "shared-bank-account",
      })
    ).rejects.toThrow("Pool owner's slot account cannot be the same as the pool account");

    expect(PoolRepo.update).not.toHaveBeenCalled();
  });
});
