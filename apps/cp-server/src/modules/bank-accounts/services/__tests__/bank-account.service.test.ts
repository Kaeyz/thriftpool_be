import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  getAccountByAccountAsh: vi.fn(),
  generateAccountDetailHash: vi.fn(),
  sanitize: vi.fn((bankAccount: unknown) => bankAccount),
  validateBankAccount: vi.fn((bankAccount: unknown) => bankAccount),
  createNotification: vi.fn(),
}));

vi.mock("../../db/bank-account.repo", () => ({
  BankAccountRepo: {
    getById: mocks.getById,
    create: mocks.create,
    update: mocks.update,
    getAccountByAccountAsh: mocks.getAccountByAccountAsh,
  },
}));
vi.mock("@/modules/notifications", () => ({
  NotificationService: { createNotification: mocks.createNotification },
}));
vi.mock("../bank-account.utils", () => ({
  validateBankAccountOptions: { notFound: true },
  BankAccountUtils: {
    generateAccountDetailHash: mocks.generateAccountDetailHash,
    sanitize: mocks.sanitize,
    validateBankAccount: mocks.validateBankAccount,
  },
}));

import { BankAccountService } from "../bank-account.service";
import { NotificationService } from "@/modules/notifications";

describe("BankAccountService.updateBankAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects updates when the bank account belongs to another user", async () => {
    mocks.getById.mockResolvedValue({ user: { toString: () => "owner-id" } });

    await expect(
      BankAccountService.updateBankAccount({ loggedInUser: { id: "other-user-id" } } as never, "bank-account-id", {
        accountDetail: {},
      } as never)
    ).rejects.toMatchObject({ errorCode: 403 });

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("updates the bank account when it belongs to the logged-in user", async () => {
    const bankAccount = { id: "bank-account-id", user: { toString: () => "user-id" } };
    mocks.getById.mockResolvedValue(bankAccount);
    mocks.generateAccountDetailHash.mockReturnValue("account-hash");
    mocks.update.mockResolvedValue(bankAccount);

    await BankAccountService.updateBankAccount({ loggedInUser: { id: "user-id" } } as never, "bank-account-id", {
      accountDetail: {},
    } as never);

    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      "bank-account-id",
      expect.objectContaining({ accountHash: "account-hash" })
    );
    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "user-id",
        type: "bank_account_details_updated",
        data: { bankAccountId: "bank-account-id" },
      })
    );
  });

  it("notifies the user when a bank account is added", async () => {
    const bankAccount = { id: "bank-account-id" };
    mocks.getAccountByAccountAsh.mockResolvedValue(null);
    mocks.generateAccountDetailHash.mockReturnValue("account-hash");
    mocks.create.mockResolvedValue(bankAccount);

    await BankAccountService.createBankAccount({ loggedInUser: { id: "user-id" } } as never, { accountDetail: {} } as never);

    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "user-id",
        type: "bank_account_created",
        data: { bankAccountId: "bank-account-id" },
      })
    );
  });
});
