import { describe, expect, it } from "vitest";
import { PoolUtils } from "../pool.utils";

describe("pool invoice due date", () => {
  it("subtracts the payment deadline from the cycle end date", () => {
    const dueDate = PoolUtils.getInvoiceDueDate(new Date("2026-11-30T00:00:00.000Z"), {
      value: 10,
      unit: "day",
    });

    expect(dueDate.toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });
});

describe("pool invoice creation", () => {
  it("puts the contributing and receiving members in invoiceData", () => {
    const pool = { id: "pool-1", amount: 100, currencyCode: "NGN" };
    const slot = {
      id: "slot-1",
      slotOwner: { member: { id: "sender-1" } },
      paymentInfo: { accountType: "bank_account", bankAccount: { id: "bank-1" } },
    };
    const receiver = { member: "receiver-1", accountType: "bank_account", bankAccount: "bank-2" };
    const invoice = PoolUtils.createContributionInvoice(
      pool as never,
      slot as never,
      receiver as never,
      2,
      new Date("2026-01-01"),
      new Date("2026-02-01")
    );
    expect(invoice.invoiceData).toEqual({
      pool: "pool-1",
      poolSlot: "slot-1",
      turnNumber: 2,
      senderMember: "sender-1",
      receiverMember: "receiver-1",
    });
    expect(invoice.sender).toEqual({ accountType: "bank_account", bankAccount: "bank-1" });
    expect(invoice.receiver).toEqual({ accountType: "bank_account", bankAccount: "bank-2" });
  });

  it("creates a pool-account payout with the pool owner as sender and slot owner as receiver", () => {
    const pool = {
      id: "pool-1",
      amount: 100,
      currencyCode: "NGN",
      paymentMode: "via_pool_account",
      poolMembers: [{ role: "owner", member: { id: "owner-1" } }],
      poolAccountInfo: { accountType: "bank_account", bankAccount: { id: "pool-bank" } },
    };
    const slot = {
      id: "slot-1",
      slotOwner: { member: { id: "recipient-1" } },
      paymentInfo: { accountType: "bank_account", bankAccount: { id: "recipient-bank" } },
    };
    const invoice = PoolUtils.createPoolAccountInvoice(
      pool as never,
      slot as never,
      3,
      2,
      new Date("2026-01-01"),
      new Date("2026-02-01")
    );
    expect(invoice.invoiceData).toEqual({
      pool: "pool-1",
      poolSlot: "slot-1",
      turnNumber: 2,
      senderMember: "owner-1",
      receiverMember: "recipient-1",
    });
    expect(invoice.amount).toBe(300);
    expect(invoice.sender.bankAccount).toBe("pool-bank");
    expect(invoice.receiver.bankAccount).toBe("recipient-bank");
  });
});

describe("pool owner slot account validation", () => {
  const pool = {
    paymentMode: "via_pool_account",
    poolMembers: [{ role: "owner", member: { id: "owner-member" } }],
    poolAccountInfo: { bankAccount: { id: "pool-bank-account" } },
  };

  it("rejects the pool account as the pool owner's slot account", () => {
    expect(() => PoolUtils.validatePoolOwnerSlotAccount(pool as never, "owner-member", "pool-bank-account")).toThrow(
      "Pool owner's slot account cannot be the same as the pool account"
    );
  });

  it("allows another account or a non-owner slot to use the account", () => {
    expect(() => PoolUtils.validatePoolOwnerSlotAccount(pool as never, "owner-member", "other-bank-account")).not.toThrow();
    expect(() => PoolUtils.validatePoolOwnerSlotAccount(pool as never, "another-member", "pool-bank-account")).not.toThrow();
  });

  it("checks a pool account proposed by an update", () => {
    expect(() =>
      PoolUtils.validatePoolOwnerSlotAccount(pool as never, "owner-member", "pool-bank-account", {
        paymentMode: "via_pool_account",
        poolBankAccountId: "pool-bank-account",
      })
    ).toThrow("Pool owner's slot account cannot be the same as the pool account");
  });

  it("prevents starting a pool when its owner slot already uses the pool account", () => {
    const poolWithOwnerAccount = {
      noOfSlots: 1,
      paymentMode: "via_pool_account",
      paymentInterval: "monthly",
      paymentDeadline: { value: 1, unit: "day" },
      poolMembers: [{ role: "owner", member: { id: "owner-member" } }],
      poolAccountInfo: { accountType: "bank_account", bankAccount: { id: "pool-bank-account" } },
    };
    const ownerSlot = {
      id: "slot-id",
      position: 1,
      slotOwner: { status: "approved", member: { id: "owner-member" } },
      paymentInfo: { accountType: "bank_account", bankAccount: { id: "pool-bank-account" } },
    };

    expect(() => PoolUtils.createPoolStartPlan(poolWithOwnerAccount as never, [ownerSlot] as never)).toThrow(
      "Pool owner's slot account cannot be the same as the pool account"
    );
  });
});
