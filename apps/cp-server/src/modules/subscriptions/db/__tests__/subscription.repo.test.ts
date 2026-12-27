import { beforeEach, describe, expect, it, vi } from "vitest";
import { SubscriptionRepository } from "../subscription.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

const mocks = vi.hoisted(() => {
  const save = vi.fn();
  const Subscription = Object.assign(
    vi.fn(function (this: { save: typeof save }, _input: unknown) {
      this.save = save;
    }),
    {
      findById: vi.fn(),
      findOne: vi.fn(),
      findByIdAndUpdate: vi.fn(),
      find: vi.fn(),
      countDocuments: vi.fn(),
    }
  );
  return { Subscription, save };
});

vi.mock("../subscription", () => ({ SubscriptionModel: mocks.Subscription }));

describe("SubscriptionRepository", () => {
  const session = { id: "session" };
  const ctx = { session, requestSource: "admin-app" } as unknown as Ctx;
  let query: Promise<unknown[]> & {
    select: ReturnType<typeof vi.fn>;
    skip: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    sort: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    query = Object.assign(Promise.resolve(["subscription"]), {
      select: vi.fn(),
      skip: vi.fn(),
      limit: vi.fn(),
      sort: vi.fn(),
    });
    query.select.mockReturnValue(query);
    query.skip.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    query.sort.mockReturnValue(query);
  });

  it("creates inside the ctx session", async () => {
    mocks.save.mockResolvedValue({ id: "s1" });
    await expect(SubscriptionRepository.create(ctx, { currency: "NGN" } as never)).resolves.toEqual({ id: "s1" });
    expect(mocks.Subscription).toHaveBeenCalledWith({ currency: "NGN" });
    expect(mocks.save).toHaveBeenCalledWith({ session });
  });

  it("finds by id and updates returning the new document", async () => {
    mocks.Subscription.findById.mockResolvedValue("doc");
    mocks.Subscription.findByIdAndUpdate.mockResolvedValue("updated");

    await expect(SubscriptionRepository.getById(ctx, "s1")).resolves.toBe("doc");
    await expect(SubscriptionRepository.update(ctx, "s1", { autoRenew: true })).resolves.toBe("updated");
    expect(mocks.Subscription.findByIdAndUpdate).toHaveBeenCalledWith("s1", { autoRenew: true }, { new: true, session });
  });

  it("finds the active subscription of a community", async () => {
    mocks.Subscription.findOne.mockResolvedValue("active");
    await expect(SubscriptionRepository.getCommunityActiveSubscription(ctx, "community-1")).resolves.toBe("active");
    expect(mocks.Subscription.findOne).toHaveBeenCalledWith({ community: "community-1", status: "active" }, {}, { session });
  });

  it("updates the next billing date in the current session", async () => {
    mocks.Subscription.findByIdAndUpdate.mockResolvedValue("updated");

    await expect(SubscriptionRepository.update(ctx, "s1", { nextBillingDate: "2026-02-28" })).resolves.toBe("updated");
    expect(mocks.Subscription.findByIdAndUpdate).toHaveBeenCalledWith(
      "s1",
      { nextBillingDate: "2026-02-28" },
      { new: true, session }
    );
  });

  describe("getAll", () => {
    it("returns paginated subscriptions with an empty filter by default", async () => {
      mocks.Subscription.find.mockReturnValue(query);
      mocks.Subscription.countDocuments.mockResolvedValue(1);

      await expect(SubscriptionRepository.getAll(ctx, {} as never)).resolves.toEqual({
        data: ["subscription"],
        count: 1,
        page: 1,
        limit: 10,
      });
      expect(mocks.Subscription.countDocuments).toHaveBeenCalledWith({}, { session });
      expect(query.skip).toHaveBeenCalledWith(0);
      expect(query.limit).toHaveBeenCalledWith(10);
      expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    });

    it("maps every supported filter", async () => {
      mocks.Subscription.find.mockReturnValue(query);
      mocks.Subscription.countDocuments.mockResolvedValue(1);

      await SubscriptionRepository.getAll(ctx, {
        status: "expired",
        communityId: "community-1",
        pricingPlanId: "plan-1",
        page: 2,
        limit: 4,
      } as never);

      const filter = { status: "expired", community: "community-1", pricingPlan: "plan-1" };
      expect(mocks.Subscription.find).toHaveBeenCalledWith(filter, null, { session });
      expect(query.skip).toHaveBeenCalledWith(4);
    });
  });
});
