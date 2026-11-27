import type { Router } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoleInputSchema, RolesQueryInputSchema } from "../../common/role.zod";
import { AdminAppRoleSchemas } from "../role.admin-schema";
import { adminAppRoleRouter } from "../role.routes";
import { useApiCtx } from "@/runtime/http/config/http-context";

vi.mock("@/runtime/http/config/http-context", () => ({
  useApiCtx: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()),
}));

const createRouter = () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
});

describe("adminAppRoleRouter", () => {
  beforeEach(() => vi.clearAllMocks());

  it("registers authenticated role and permission endpoints", () => {
    const router = createRouter();
    adminAppRoleRouter("/p", router as unknown as Router);

    expect(router.get.mock.calls.map(([path]) => path)).toEqual(["/p/roles/permissions", "/p/roles"]);
    expect(router.put.mock.calls.map(([path]) => path)).toEqual(["/p/roles/:id"]);
    expect(router.delete.mock.calls.map(([path]) => path)).toEqual(["/p/roles/:id"]);
    expect(router.post.mock.calls.map(([path]) => path)).toEqual(["/p/roles"]);
    expect(useApiCtx).toHaveBeenCalledTimes(5);
  });
});

it("validates role inputs and coerces pagination query values", () => {
  expect(RoleInputSchema.safeParse({ name: "Ops", description: "Operations", permissions: ["roles:read"] }).success).toBe(true);
  expect(RoleInputSchema.safeParse({}).success).toBe(false);
  expect(RolesQueryInputSchema.parse({ page: "2", limit: "5" })).toMatchObject({ page: 2, limit: 5 });
});

it("documents the role schemas", () => {
  expect(Object.keys(AdminAppRoleSchemas).sort()).toEqual(["GetRolesRS", "PermissionsRS", "Role", "RoleInput", "RoleRS"]);
  expect(AdminAppRoleSchemas.RoleInput).toMatchObject({
    required: expect.arrayContaining(["name", "permissions", "description"]),
  });
});
