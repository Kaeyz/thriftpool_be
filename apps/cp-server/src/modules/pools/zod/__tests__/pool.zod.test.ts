import { describe, expect, it } from "vitest";
import { PoolInputSchema } from "../pool.zod";

const poolInput = {
  name: "Pool",
  description: "Test pool",
  amount: 100,
  currencyCode: "NGN",
  paymentMode: "direct_payment",
  noOfSlot: 2,
};

describe("pool payment deadline", () => {
  it.each([
    ["monthly", 15, "day", true],
    ["monthly", 16, "day", false],
    ["weekly", 3, "day", true],
    ["weekly", 4, "day", false],
    ["monthly", 2, "week", true],
    ["weekly", 1, "week", false],
  ] as const)("validates a %s deadline of %s %s", (paymentInterval, value, unit, expectedValid) => {
    const result = PoolInputSchema.safeParse({
      ...poolInput,
      paymentInterval,
      paymentDeadline: { value, unit },
    });

    expect(result.success).toBe(expectedValid);
    if (!expectedValid && !result.success) {
      expect(result.error.issues[0]?.path).toEqual(["paymentDeadline"]);
    }
  });
});
