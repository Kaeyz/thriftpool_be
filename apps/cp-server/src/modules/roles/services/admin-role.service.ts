import { AppError, StatusCodes } from "@packages/core/res-config";
import { adminDefaultRoleData } from "../common/role.const";
import * as roleResponses from "../common/role.res";
import { RoleUtils } from "../common/role.utils";
import { RoleRepository } from "../db/role.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class AdminRoleService {
  static async getDefaultAdminRole(ctx: Ctx) {
    const defaultRole = (await RoleRepository.getDefaultRoles(ctx)).find((role) => role.key === adminDefaultRoleData.key);
    if (!defaultRole) {
      const newRole = await RoleRepository.create(ctx, adminDefaultRoleData);
      if (!newRole) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, roleResponses.ROLE_NOT_CREATED);
      return { data: RoleUtils.sanitize(newRole), message: roleResponses.ROLE_CREATED };
    }
    return { data: RoleUtils.sanitize(defaultRole), message: "Default admin role retrieved" };
  }
}
