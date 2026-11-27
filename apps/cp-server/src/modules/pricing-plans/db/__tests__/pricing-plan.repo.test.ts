import { beforeEach, describe, expect, it, vi } from "vitest";
import { PricingPlanRepository } from "../pricing-plan.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

const mocks = vi.hoisted(() => {
  const save = vi.fn();
  const PricingPlan = Object.assign(
    vi.fn(function (this: { save: typeof save }, _input: unknown) {
      this.save = save;
    }),
    {
      findById: vi.fn(),
      findOne: vi.fn(),
      findByIdAndUpdate: vi.fn(),
      findByIdAndDelete: vi.fn(),
      find: vi.fn(),
      countDocuments: vi.fn(),
    }
  );
  return { PricingPlan, save };
});

vi.mock("../pricing-plan", () => ({ PricingPlan: mocks.PricingPlan }));

describe("PricingPlanRepository", () => {
  const session = { id: "session" };
  const ctx = { session, requestSource: "web-app" } as unknown as Ctx;
  let query: Promise<unknown[]> & {
    select: ReturnType<typeof vi.fn>;
    skip: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    sort: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    query = Object.assign(Promise.resolve(["plan"]), {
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

  it("creates using the active database session", async () => {
    mocks.save.mockResolvedValue({ id: "p1" });
    await expect(PricingPlanRepository.create(ctx, { name: "Basic" } as never)).resolves.toEqual({ id: "p1" });
    expect(mocks.PricingPlan).toHaveBeenCalledWith({ name: "Basic" });
    expect(mocks.save).toHaveBeenCalledWith({ session });
  });

  it("looks up, updates, and deletes with the active session", async () => {
    mocks.PricingPlan.findById.mockResolvedValue("byId");
    mocks.PricingPlan.findOne.mockResolvedValue("byKey");
    mocks.PricingPlan.findByIdAndUpdate.mockResolvedValue("updated");
    mocks.PricingPlan.findByIdAndDelete.mockResolvedValue("deleted");

    await expect(PricingPlanRepository.getById(ctx, "p1")).resolves.toBe("byId");
    await expect(PricingPlanRepository.getByKey(ctx, "basic")).resolves.toBe("byKey");
    expect(mocks.PricingPlan.findOne).toHaveBeenCalledWith({ key: "basic" }, {}, { session });
    await expect(PricingPlanRepository.update(ctx, "p1", { isDefaultPlan: true })).resolves.toBe("updated");
    expect(mocks.PricingPlan.findByIdAndUpdate).toHaveBeenCalledWith("p1", { isDefaultPlan: true }, { new: true, session });
    await expect(PricingPlanRepository.delete(ctx, "p1")).resolves.toBe("deleted");
    expect(mocks.PricingPlan.findByIdAndDelete).toHaveBeenCalledWith("p1", { session });
  });

  it("returns paginated plans with an empty filter by default", async () => {
    mocks.PricingPlan.find.mockReturnValue(query);
    mocks.PricingPlan.countDocuments.mockResolvedValue(1);
    await expect(PricingPlanRepository.getAll(ctx, {})).resolves.toEqual({
      data: ["plan"],
      count: 1,
      page: 1,
      limit: 10,
    });
    expect(mocks.PricingPlan.countDocuments).toHaveBeenCalledWith({}, { session });
    expect(query.skip).toHaveBeenCalledWith(0);
    expect(query.limit).toHaveBeenCalledWith(10);
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
  });

  it.each([
    ["true", true],
    ["false", false],
  ])("converts isDefaultPlan=%s to a boolean filter", async (value, expected) => {
    mocks.PricingPlan.find.mockReturnValue(query);
    mocks.PricingPlan.countDocuments.mockResolvedValue(0);

    await PricingPlanRepository.getAll(ctx, { isDefaultPlan: value } as never);

    expect(mocks.PricingPlan.find).toHaveBeenCalledWith({ isDefaultPlan: expected }, null, { session });
  });
});
