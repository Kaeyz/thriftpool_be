import { describe, expect, it } from "vitest";
import { Pool } from "../pool.model";

describe("pool currency", () => {
  it("prevents changing the currency of an existing pool", () => {
    const pool = Pool.hydrate({ currencyCode: "NGN" });
    pool.set("currencyCode", "USD");
    expect(pool.currencyCode).toBe("NGN");
  });
});
