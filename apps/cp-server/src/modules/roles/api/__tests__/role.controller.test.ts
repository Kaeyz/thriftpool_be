import type { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoleService } from "../../services/role.service";
import { RoleController } from "../role.controller";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { adminPortalPermissions } from "@/lib/permissions/admin-portal";

vi.mock("../../services/role.service");

const ctx: Ctx = { requestSource: "system" };
const makeResponse = () => {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res as unknown as Response;
};

describe("RoleController", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a role from the request body", async () => {
    const req = { ctx, body: { name: "Ops" } } as unknown as Request;
    const res = makeResponse();
    vi.mocked(RoleService.createCustomRole).mockResolvedValueOnce({ data: { id: "r1" } } as never);

    await RoleController.createRole(req, res);

    expect(RoleService.createCustomRole).toHaveBeenCalledWith(ctx, req.body);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("returns the admin permission catalogue", async () => {
    const res = makeResponse();

    await RoleController.getAdminPermissions({} as Request, res);

    expect(adminPortalPermissions).toHaveProperty("general");
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: adminPortalPermissions }));
  });

  it("passes only supported validated query fields to the service", async () => {
    const query = { search: "s", limit: 3, page: 2, type: "custom", sortKey: "name", sortDir: "asc", extra: "ignored" };
    const req = { ctx, query } as unknown as Request;
    const res = makeResponse();
    vi.mocked(RoleService.getRoles).mockResolvedValueOnce({ data: [] } as never);

    await RoleController.getRoles(req, res);

    expect(RoleService.getRoles).toHaveBeenCalledWith(ctx, {
      search: "s",
      limit: 3,
      page: 2,
      type: "custom",
      sortKey: "name",
      sortDir: "asc",
    });
  });

  it("uses the route ID when updating and deleting", async () => {
    const res = makeResponse();
    vi.mocked(RoleService.updateCustomRole).mockResolvedValueOnce({ data: null } as never);
    vi.mocked(RoleService.deleteCustomRole).mockResolvedValueOnce({ data: null } as never);

    await RoleController.updateRole({ ctx, params: { id: "r1" }, body: { name: "Ops" } } as never, res);
    await RoleController.deleteRole({ ctx, params: { id: "r2" } } as never, res);

    expect(RoleService.updateCustomRole).toHaveBeenCalledWith(ctx, "r1", { name: "Ops" });
    expect(RoleService.deleteCustomRole).toHaveBeenCalledWith(ctx, "r2");
  });
});
