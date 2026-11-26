import { AppError, StatusCodes } from "@packages/core/res-config";
import { getApiSuccessResponse } from "@packages/runtime/http";
import type { Request, Response } from "express";
import type { GetRolesQuery } from "../common/role.dto";
import { RoleService } from "../services/role.service";
import { adminPortalPermissions } from "@/lib/permissions/admin-portal";

const getRoleId = (req: Request): string => {
  const roleId = req.params.id;
  if (typeof roleId !== "string") throw new AppError(StatusCodes.INVALID_INPUT, "Invalid role ID");
  return roleId;
};

export class RoleController {
  static async getAdminPermissions(_req: Request, res: Response) {
    return getApiSuccessResponse(res, { data: adminPortalPermissions });
  }

  static async createRole(req: Request, res: Response) {
    const serviceResponse = await RoleService.createCustomRole(req.ctx, req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async getRoles(req: Request, res: Response) {
    const { search, limit, page, type, sortKey, sortDir } = req.query as GetRolesQuery;
    const query = { search, limit, page, type, sortKey, sortDir };
    const serviceResponse = await RoleService.getRoles(req.ctx, query);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async updateRole(req: Request, res: Response) {
    const serviceResponse = await RoleService.updateCustomRole(req.ctx, getRoleId(req), req.body);
    return getApiSuccessResponse(res, serviceResponse);
  }

  static async deleteRole(req: Request, res: Response) {
    const serviceResponse = await RoleService.deleteCustomRole(req.ctx, getRoleId(req));
    return getApiSuccessResponse(res, serviceResponse);
  }
}
