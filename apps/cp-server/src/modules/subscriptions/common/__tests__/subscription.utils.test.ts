import { describe, expect, it } from "vitest";
import { SubscriptionUtils } from "../subscription.utils";

describe("SubscriptionUtils.sanitize", () => {
  it("returns the serialized subscription", () => {
    expect(SubscriptionUtils.sanitize({ toJSON: () => ({ id: "s1" }) } as never)).toEqual({ id: "s1" });
  });
});

describe("SubscriptionUtils date helpers", () => {
  it("formats dates as ISO calendar dates", () => {
    expect(SubscriptionUtils.formatDate(new Date("2026-01-31T12:00:00.000Z"))).toBe("2026-01-31");
  });

  it("clamps end dates to the last day of shorter months", () => {
    expect(SubscriptionUtils.getEndDate(new Date("2026-01-31T12:00:00.000Z"), 1)).toBe("2026-02-28");
  });
});
