import type { Request, Response, Router } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pricingFeaturesOptions } from "../../common/pricing-plan.const";
import { PricingPlanApiService } from "../../services/pricing-plan.service";
import { PricingPlanController } from "../pricing-plan.controller";
import { adminAppPricingPlanRouter, webAppPricingPlanRouter } from "../pricing-plan.route";
import { AdminAppPricingPlanSchemas, WebAppPricingPlanSchemas } from "../pricing-plan.schema";

vi.mock("@packages/runtime/http", () => ({
  catchHttpError: (handler: unknown) => handler,
  getApiSuccessResponse: (res: { status: (code: number) => { json: (body: unknown) => unknown } }, body: unknown) =>
    res.status(200).json({ statusCode: 200, ...(body as object) }),
  validateHttpInput: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));
vi.mock("@/runtime/http/config/http-context", () => ({
  useApiCtx: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));

const service = {
  createPricingPlan: vi.spyOn(PricingPlanApiService, "createPricingPlan"),
  getPricingPlans: vi.spyOn(PricingPlanApiService, "getPricingPlans"),
  updatePricingPlan: vi.spyOn(PricingPlanApiService, "updatePricingPlan"),
  deletePricingPlan: vi.spyOn(PricingPlanApiService, "deletePricingPlan"),
  setDefaultPricingPlan: vi.spyOn(PricingPlanApiService, "setDefaultPricingPlan"),
};

const createReq = (overrides: Record<string, unknown> = {}) =>
  ({
    ctx: { requestSource: "admin-app" },
    body: {},
    query: {},
    params: {},
    ...overrides,
  }) as unknown as Request;

const createRes = () =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  }) as unknown as Response;

const createRouterRecorder = () => {
  const routes: { method: string; path: string; handlers: unknown[] }[] = [];
  const router = Object.fromEntries(
    ["get", "post", "put", "delete"].map((method) => [
      method,
      (path: string, ...handlers: unknown[]) => {
        routes.push({ method, path, handlers });
        return router;
      },
    ])
  ) as unknown as Router;
  return { router, routes };
};

describe("PricingPlanController", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    service.createPricingPlan.mockResolvedValue({ data: "created" } as never);
  });

  it("returns the static feature options", async () => {
    const res = createRes();
    await PricingPlanController.getPricingFeaturesOptions(createReq(), res);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 200, data: pricingFeaturesOptions }));
  });

  it("creates a plan from the request body", async () => {
    const req = createReq({ body: { name: "Basic" } });
    const res = createRes();
    await PricingPlanController.createPricingPlan(req, res);
    expect(service.createPricingPlan).toHaveBeenCalledWith(req.ctx, { name: "Basic" });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: "created" }));
  });

  it("lists plans forwarding only supported query fields", async () => {
    const req = createReq({ query: { search: "a", limit: 1, page: 2, type: "custom", isDefaultPlan: "true", extra: "x" } });
    service.getPricingPlans.mockResolvedValue({ data: [] } as never);
    await PricingPlanController.getPricingPlans(req, createRes());
    expect(service.getPricingPlans).toHaveBeenCalledWith(req.ctx, {
      search: "a",
      limit: 1,
      page: 2,
      type: "custom",
      isDefaultPlan: "true",
      sortDir: undefined,
      sortKey: undefined,
    });
  });

  it("forces the general type for general plans even if another type is requested", async () => {
    const req = createReq({ query: { type: "custom", search: "a" } });
    service.getPricingPlans.mockResolvedValue({ data: [] } as never);
    await PricingPlanController.getGeneralPricingPlans(req, createRes());
    expect(service.getPricingPlans).toHaveBeenCalledWith(req.ctx, expect.objectContaining({ type: "general", search: "a" }));
  });

  it.each([
    ["updatedPricingPlan", "updatePricingPlan", { name: "N" }, ["p1", { name: "N" }]],
    ["deletePricingPlan", "deletePricingPlan", {}, ["p1"]],
    ["setDefaultPricingPlan", "setDefaultPricingPlan", {}, ["p1"]],
  ] as const)("%s delegates with the route id", async (controllerMethod, serviceMethod, body, args) => {
    const req = createReq({ params: { id: "p1" }, body });
    service[serviceMethod].mockResolvedValue({ message: "ok" } as never);
    const res = createRes();

    await PricingPlanController[controllerMethod](req, res);

    expect(service[serviceMethod]).toHaveBeenCalledWith(req.ctx, ...args);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "ok" }));
  });

  it("registers every pricing plan route", () => {
    const { router, routes } = createRouterRecorder();
    adminAppPricingPlanRouter("/api", router);
    const registered = routes.map((r) => `${r.method} ${r.path}`);
    expect(registered).toContain("get /api/pricing-plans/feature-options");
    expect(registered).toContain("get /api/pricing-plans/:id/set-default");
    expect(registered).toHaveLength(6);
    routes.forEach((r) => expect(r.handlers.length).toBeGreaterThanOrEqual(2));
  });

  it("registers public pricing plan routes", () => {
    const { router, routes } = createRouterRecorder();
    webAppPricingPlanRouter("/api", router);
    expect(routes.length).toBeGreaterThan(0);
  });

  it("exposes json schemas", () => {
    expect(Object.keys(AdminAppPricingPlanSchemas)).toContain("PricingPlanInput");
    expect(Object.keys(WebAppPricingPlanSchemas)).toContain("PricingPlan");
  });
});
