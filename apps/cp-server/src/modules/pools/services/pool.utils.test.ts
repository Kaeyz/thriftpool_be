import { describe, expect, it } from "vitest";
import { PoolUtils } from "./pool.utils";

describe("pool invoice due date", () => {
  it("subtracts the payment deadline from the cycle end date", () => {
    const dueDate = PoolUtils.getInvoiceDueDate(new Date("2026-11-30T00:00:00.000Z"), {
      value: 10,
      unit: "day",
    });

    expect(dueDate.toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });
});
