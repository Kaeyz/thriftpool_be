import { describe, expect, it } from "vitest";
import { Invoice } from "../invoice.model";
import { INVOICES } from "@/lib/definitions";

const id = "507f1f77bcf86cd799439011";
const invoice = {
  ref: "INV-test",
  type: "pool",
  invoiceData: { pool: id, poolSlot: id, turnNumber: 1, senderMember: id, receiverMember: id },
  sender: { accountType: "bank_account", bankAccount: id },
  receiver: { accountType: "bank_account", bankAccount: id },
  amount: 10,
  currencyCode: "NGN",
  issuedAt: new Date(),
  dueDate: new Date(),
};

describe("invoice model", () => {
  it("stores pool data and members under invoiceData", () => {
    const document = new Invoice(invoice);
    expect(document.validateSync()).toBeUndefined();
    expect(document.invoiceData.senderMember.toString()).toBe(id);
    expect(document.invoiceData.receiverMember.toString()).toBe(id);
    expect(Invoice.modelName).toBe(INVOICES);
  });

  it.each(["pool", "poolSlot", "turnNumber", "senderMember", "receiverMember"] as const)(
    "requires pool invoiceData.%s",
    (field) => {
      const document = new Invoice({ ...invoice, invoiceData: { ...invoice.invoiceData, [field]: undefined } });
      expect(Object.keys(document.validateSync()?.errors ?? {})).toContain(`invoiceData.${field}`);
    }
  );

  it("enforces pool slot and turn uniqueness only for pool invoices", () => {
    expect(Invoice.schema.indexes()).toContainEqual([
      { "invoiceData.poolSlot": 1, "invoiceData.turnNumber": 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { type: "pool" } }),
    ]);
  });
});
