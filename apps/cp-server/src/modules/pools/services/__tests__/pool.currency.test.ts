import { AccountType, CurrencyCode } from "@packages/core/enums";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PoolInput } from "../../common/pool.dto";
import { PoolSlotRepo } from "../../db/repo/pool-slot.repo";
import { PoolRepo } from "../../db/repo/pool.repo";
import { PoolService } from "../pool.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { BankAccountService } from "@/modules/bank-accounts";
import { ISCommunitySchema } from "@/modules/communities/zod/community.zod";

vi.mock("../../db/repo/pool.repo", () => ({
  PoolRepo: { getAll: vi.fn(), create: vi.fn(), getById: vi.fn(), update: vi.fn() },
}));
vi.mock("../../db/repo/pool-slot.repo", () => ({ PoolSlotRepo: { getAll: vi.fn() } }));
vi.mock("@/modules/bank-accounts", () => ({ BankAccountService: { getBankAccount: vi.fn() } }));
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
    vi.mocked(BankAccountService.getBankAccount).mockResolvedValue({
      data: { user: "owner-user", accountDetail: { currencyCode: CurrencyCode.NGN } },
    } as never);
  });

  it.each([CurrencyCode.NGN, CurrencyCode.USD])("allows a supported %s pool", async (currencyCode) => {
    await PoolService.createPool(ctx, { ...input, currencyCode });
    expect(PoolRepo.create).toHaveBeenCalledWith(ctx, expect.objectContaining({ currencyCode }));
  });

  it("counts only ongoing pools against the community limit", async () => {
    vi.mocked(PoolRepo.getAll).mockResolvedValueOnce({ data: [], count: 1, page: 1, limit: 1 });

    await expect(PoolService.createPool(ctx, input)).rejects.toThrow("Plan limit reached for noOfActivePools");

    expect(PoolRepo.getAll).toHaveBeenCalledOnce();
    expect(PoolRepo.getAll).toHaveBeenCalledWith(ctx, {
      communityId: community.id,
      status: "ongoing",
      page: 1,
      limit: 1,
    });
    expect(PoolRepo.create).not.toHaveBeenCalled();
  });

  it("does not count initiated or completed pools toward the community limit", async () => {
    vi.mocked(PoolRepo.getAll).mockResolvedValueOnce({ data: [], count: 0, page: 1, limit: 1 });

    await PoolService.createPool(ctx, input);

    expect(PoolRepo.getAll).toHaveBeenCalledOnce();
    expect(PoolRepo.getAll).toHaveBeenCalledWith(ctx, expect.objectContaining({ status: "ongoing" }));
    expect(PoolRepo.create).toHaveBeenCalledOnce();
  });

  it("rejects an unsupported currency before creating a pool", async () => {
    await expect(PoolService.createPool(ctx, { ...input, currencyCode: CurrencyCode.EUR })).rejects.toThrow(
      "Currency is not supported by this community"
    );
    expect(PoolRepo.create).not.toHaveBeenCalled();
  });

  it("rejects a pool account that belongs to another user", async () => {
    vi.mocked(BankAccountService.getBankAccount).mockResolvedValue({
      data: { user: "another-user", accountDetail: { currencyCode: CurrencyCode.NGN } },
    } as never);
    const ownerCtx = { ...ctx, loggedInUser: { id: "owner-user" } } as never;

    await expect(
      PoolService.createPool(ownerCtx, {
        ...input,
        paymentMode: "via_pool_account",
        poolAccountType: AccountType.BankAccount,
        poolBankAccountId: "bank-account",
      })
    ).rejects.toThrow("Pool bank account must belong to the pool owner");

    expect(PoolRepo.create).not.toHaveBeenCalled();
  });

  it("rejects a pool account whose currency differs from the pool", async () => {
    vi.mocked(BankAccountService.getBankAccount).mockResolvedValue({
      data: { user: "owner-user", accountDetail: { currencyCode: CurrencyCode.EUR } },
    } as never);
    const ownerCtx = { ...ctx, loggedInUser: { id: "owner-user" } } as never;

    await expect(
      PoolService.createPool(ownerCtx, {
        ...input,
        paymentMode: "via_pool_account",
        poolAccountType: AccountType.BankAccount,
        poolBankAccountId: "bank-account",
      })
    ).rejects.toThrow("Pool bank account currency must match the pool currency");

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
      poolMembers: [{ role: "owner", member: { id: "owner-member", user: { id: "owner-user" } } }],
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

  it.each([
    {
      account: { user: "another-user", accountDetail: { currencyCode: CurrencyCode.NGN } },
      message: "Pool bank account must belong to the pool owner",
    },
    {
      account: { user: "owner-user", accountDetail: { currencyCode: CurrencyCode.EUR } },
      message: "Pool bank account currency must match the pool currency",
    },
  ])("rejects invalid pool account details when editing: $message", async ({ account, message }) => {
    vi.mocked(PoolRepo.getById).mockResolvedValue({
      status: "initiated",
      currencyCode: CurrencyCode.NGN,
      paymentMode: "direct_payment",
      noOfSlots: 2,
      poolMembers: [{ role: "owner", member: { id: "owner-member", user: { id: "owner-user" } } }],
    } as never);
    vi.mocked(BankAccountService.getBankAccount).mockResolvedValue({ data: account } as never);

    await expect(
      PoolService.updatePool(ctx, "pool-id", {
        ...input,
        paymentMode: "via_pool_account",
        poolAccountType: AccountType.BankAccount,
        poolBankAccountId: "bank-account",
      })
    ).rejects.toThrow(message);

    expect(PoolRepo.update).not.toHaveBeenCalled();
    expect(PoolSlotRepo.getAll).not.toHaveBeenCalled();
  });
});
