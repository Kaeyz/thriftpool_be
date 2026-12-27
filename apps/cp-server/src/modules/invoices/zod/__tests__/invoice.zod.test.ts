import { describe, expect, it } from "vitest";
import { InvoicesQueryInputSchema } from "../invoice.zod";

describe("invoice query", () => {
  it("accepts a turn number from an HTTP query", () => {
    expect(InvoicesQueryInputSchema.parse({ turnNumber: "2" }).turnNumber).toBe(2);
  });

  it.each(["0", "-1", "1.5", "invalid"])("rejects invalid turn number %s", (turnNumber) => {
    expect(InvoicesQueryInputSchema.safeParse({ turnNumber }).success).toBe(false);
  });
});
