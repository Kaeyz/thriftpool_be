import { AppError, StatusCodes } from "@packages/core/res-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as responses from "../../common/pricing-plan.res";
import { PricingPlanRepository } from "../../db/pricing-plan.repo";
import { PricingPlanApiService } from "../pricing-plan.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { expectAppError } from "@/lib/helpers/test";

vi.mock("../../db/pricing-plan.repo");

const repo = {
  create: vi.mocked(PricingPlanRepository.create),
  getAll: vi.mocked(PricingPlanRepository.getAll),
  getById: vi.mocked(PricingPlanRepository.getById),
  getByKey: vi.mocked(PricingPlanRepository.getByKey),
  update: vi.mocked(PricingPlanRepository.update),
  delete: vi.mocked(PricingPlanRepository.delete),
};

const makeDoc = (overrides: Record<string, unknown> = {}) => {
  const doc: Record<string, unknown> = {
    id: "plan-1",
    name: "Basic Plan",
    key: "basic_plan",
    description: "A basic plan",
    features: {
      noOfMembers: 15,
      noOfActivePools: 1,
      noOfPoolSlots: 7,
    },
    defaultDurationInMonths: 1,
    type: "general",
    isDefaultPlan: false,
    priceOptions: { NGN: 1, USD: 1, EUR: 1, GBP: 1 },
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    ...overrides,
  };
  doc.toJSON = () => Object.fromEntries(Object.entries(doc).filter(([key]) => key !== "toJSON"));
  return doc as never;
};

describe("PricingPlanApiService", () => {
  const ctx: Ctx = { requestSource: "admin-app" };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("createPricingPlan", () => {
    it("rejects a plan whose generated key already exists", async () => {
      repo.getByKey.mockResolvedValue(makeDoc());
      await expectAppError(
        () => PricingPlanApiService.createPricingPlan(ctx, { name: "Basic Plan" } as never),
        new AppError(StatusCodes.BAD_REQUEST, responses.PRICING_PLAN_WITH_NAME_EXIST)
      );
      expect(repo.create).not.toHaveBeenCalled();
    });

    it("derives a snake_case key from the plan name", async () => {
      repo.getByKey.mockResolvedValue(null);
      repo.create.mockResolvedValue(makeDoc());

      const result = await PricingPlanApiService.createPricingPlan(ctx, { name: "Super Basic Plan" } as never);

      expect(repo.getByKey).toHaveBeenCalledWith(ctx, "super_basic_plan");
      expect(repo.create).toHaveBeenCalledWith(ctx, { name: "Super Basic Plan", key: "super_basic_plan" });
      expect(result).toMatchObject({
        data: { id: "plan-1", name: "Basic Plan", isDefaultPlan: false },
        message: responses.PRICING_PLAN_CREATED,
      });
    });
  });

  it("returns pricing plans from the repository", async () => {
    const page = { data: [], count: 0, page: 1, limit: 10 };
    repo.getAll.mockResolvedValue(page);
    await expect(PricingPlanApiService.getPricingPlans(ctx, { type: "general" })).resolves.toEqual({
      data: page,
      message: responses.PRICING_PLANS_RETRIEVED,
    });
    expect(repo.getAll).toHaveBeenCalledWith(ctx, { type: "general" });
  });

  describe("updatePricingPlan", () => {
    it("updates the plan key when its name changes", async () => {
      repo.getByKey.mockResolvedValue(null);
      repo.update.mockResolvedValue(makeDoc({ name: "New Plan", key: "new_plan" }));

      await PricingPlanApiService.updatePricingPlan(ctx, "plan-1", { name: "New Plan" } as never);

      expect(repo.getByKey).toHaveBeenCalledWith(ctx, "new_plan");
      expect(repo.update).toHaveBeenCalledWith(ctx, "plan-1", { name: "New Plan", key: "new_plan" });
    });

    it("rejects a name already used by another plan", async () => {
      repo.getByKey.mockResolvedValue(makeDoc({ id: "another-plan" }));

      await expectAppError(
        () => PricingPlanApiService.updatePricingPlan(ctx, "plan-1", { name: "Basic Plan" } as never),
        new AppError(StatusCodes.BAD_REQUEST, responses.PRICING_PLAN_WITH_NAME_EXIST)
      );
      expect(repo.update).not.toHaveBeenCalled();
    });

    it("throws NOT_FOUND when the plan does not exist", async () => {
      repo.update.mockResolvedValue(null);
      await expectAppError(
        () => PricingPlanApiService.updatePricingPlan(ctx, "x", {} as never),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND)
      );
    });

    it("returns the updated plan", async () => {
      repo.update.mockResolvedValue(makeDoc());
      const result = await PricingPlanApiService.updatePricingPlan(ctx, "plan-1", { name: "Basic Plan" } as never);
      expect(result.message).toBe(responses.PRICING_PLAN_UPDATED);
      expect(result.data).toMatchObject({ id: "plan-1" });
    });
  });

  describe("deletePricingPlan", () => {
    it("throws NOT_FOUND when the plan does not exist", async () => {
      repo.getById.mockResolvedValue(null);
      await expectAppError(
        () => PricingPlanApiService.deletePricingPlan(ctx, "x"),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND)
      );
    });

    it("refuses to delete the default plan", async () => {
      repo.getById.mockResolvedValue(makeDoc({ isDefaultPlan: true }));
      await expectAppError(
        () => PricingPlanApiService.deletePricingPlan(ctx, "plan-1"),
        new AppError(StatusCodes.BAD_REQUEST, responses.CANNOT_DELETE_DEFAULT_PLAN)
      );
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it("throws NOT_FOUND when the delete removes nothing", async () => {
      repo.getById.mockResolvedValue(makeDoc());
      repo.delete.mockResolvedValue(null);
      await expectAppError(
        () => PricingPlanApiService.deletePricingPlan(ctx, "plan-1"),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND)
      );
    });

    it("deletes a non-default plan", async () => {
      repo.getById.mockResolvedValue(makeDoc());
      repo.delete.mockResolvedValue(makeDoc());
      await expect(PricingPlanApiService.deletePricingPlan(ctx, "plan-1")).resolves.toEqual({
        data: null,
        message: responses.PRICING_PLAN_DELETED,
      });
    });
  });

  describe("getPricingPlanById", () => {
    it("throws NOT_FOUND when missing", async () => {
      repo.getById.mockResolvedValue(null);
      await expectAppError(
        () => PricingPlanApiService.getPricingPlanById(ctx, "x"),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND)
      );
    });

    it("returns the sanitized plan", async () => {
      repo.getById.mockResolvedValue(makeDoc());
      await expect(PricingPlanApiService.getPricingPlanById(ctx, "plan-1")).resolves.toMatchObject({
        data: { id: "plan-1", name: "Basic Plan", isDefaultPlan: false },
        message: responses.PRICING_PLAN_RETRIEVED,
      });
    });
  });

  describe("setDefaultPricingPlan", () => {
    it("throws NOT_FOUND when missing", async () => {
      repo.getById.mockResolvedValue(null);
      await expectAppError(
        () => PricingPlanApiService.setDefaultPricingPlan(ctx, "x"),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND)
      );
    });

    it("rejects a plan that is already default", async () => {
      repo.getById.mockResolvedValue(makeDoc({ isDefaultPlan: true }));
      await expectAppError(
        () => PricingPlanApiService.setDefaultPricingPlan(ctx, "plan-1"),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_ALREADY_DEFAULT)
      );
    });

    it("replaces the existing default plan when setting a new default", async () => {
      repo.getById.mockResolvedValue(makeDoc({ id: "new-plan" }));
      repo.getAll.mockResolvedValue({ data: [{ id: "old-plan" }] as never, count: 1, page: 1, limit: 10 });
      repo.update.mockResolvedValue(makeDoc({ id: "new-plan", isDefaultPlan: true }));

      const result = await PricingPlanApiService.setDefaultPricingPlan(ctx, "new-plan");

      expect(repo.getAll).toHaveBeenCalledWith(ctx, { isDefaultPlan: "true", limit: 1 });
      expect(repo.update).toHaveBeenNthCalledWith(1, ctx, "old-plan", { isDefaultPlan: false });
      expect(repo.update).toHaveBeenNthCalledWith(2, ctx, "new-plan", { isDefaultPlan: true });
      expect(result).toMatchObject({ data: { id: "new-plan" }, message: responses.DEFAULT_PLAN_SET });
    });

    it("sets the default directly when no default exists", async () => {
      repo.getById.mockResolvedValue(makeDoc());
      repo.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });
      repo.update.mockResolvedValue(makeDoc({ isDefaultPlan: true }));

      await PricingPlanApiService.setDefaultPricingPlan(ctx, "plan-1");

      expect(repo.update).toHaveBeenCalledTimes(1);
      expect(repo.update).toHaveBeenCalledWith(ctx, "plan-1", { isDefaultPlan: true });
    });

    it("throws NOT_FOUND when the final update finds nothing", async () => {
      repo.getById.mockResolvedValue(makeDoc());
      repo.getAll.mockResolvedValue({ data: [], count: 0, page: 1, limit: 10 });
      repo.update.mockResolvedValue(null);
      await expectAppError(
        () => PricingPlanApiService.setDefaultPricingPlan(ctx, "plan-1"),
        new AppError(StatusCodes.NOT_FOUND, responses.PRICING_PLAN_NOT_FOUND)
      );
    });
  });
});
