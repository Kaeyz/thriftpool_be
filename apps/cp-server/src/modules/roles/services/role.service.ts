import { AppError, StatusCodes } from "@packages/core/res-config";
import type { GetRolesQuery, RoleInput } from "../common/role.dto";
import * as rolesResponses from "../common/role.res";
import { RoleUtils } from "../common/role.utils";
import { RoleTypeSchema } from "../common/role.zod";
import { RoleRepository } from "../db/role.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { validateIsSuperAdmin } from "@/lib/permissions/admin-portal";

const SUPER_ADMIN_PERMISSIONS_ERROR = "Only a super admin can manage super-admin permissions";

export class RoleService {
  static async createCustomRole(ctx: Ctx, roleData: RoleInput) {
    validateIsSuperAdmin(ctx, [roleData], SUPER_ADMIN_PERMISSIONS_ERROR);
    const roleKey = RoleUtils.getRoleKey(roleData.name);
    let role = await RoleRepository.getByKey(ctx, roleKey);
    if (role) throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.ROLE_WITH_NAME_EXIST);

    role = await RoleRepository.create(ctx, {
      name: roleData.name,
      description: roleData.description,
      permissions: roleData.permissions,
      key: roleKey,
      type: RoleTypeSchema.enum.custom,
    });
    if (!role) throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.ROLE_NOT_CREATED);

    return { data: RoleUtils.sanitize(role), message: rolesResponses.ROLE_CREATED };
  }

  static async getRoles(ctx: Ctx, query: GetRolesQuery) {
    const roles = await RoleRepository.getAll(ctx, query);
    return { data: roles, message: "Roles retrieved" };
  }

  static async updateCustomRole(ctx: Ctx, roleId: string, roleData: RoleInput) {
    let role = await RoleRepository.getById(ctx, roleId);
    if (!role) throw new AppError(StatusCodes.NOT_FOUND, rolesResponses.ROLE_NOT_FOUND);
    if (role.type === RoleTypeSchema.enum.default)
      throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.CANNOT_EDIT_DEFAULT_ROLE);
    validateIsSuperAdmin(ctx, [role, roleData], SUPER_ADMIN_PERMISSIONS_ERROR);

    const roleKey = RoleUtils.getRoleKey(roleData.name);
    const roleWithNameExist = await RoleRepository.getByKey(ctx, roleKey);
    if (roleWithNameExist && roleWithNameExist.id !== role.id)
      throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.ROLE_WITH_NAME_EXIST);

    role = await RoleRepository.update(ctx, roleId, {
      description: roleData.description,
      name: roleData.name,
      permissions: roleData.permissions,
      key: roleKey,
      type: role.type,
    });
    if (!role) throw new AppError(StatusCodes.NOT_FOUND, rolesResponses.ROLE_NOT_FOUND);

    return { data: RoleUtils.sanitize(role), message: rolesResponses.ROLE_UPDATED };
  }

  static async deleteCustomRole(ctx: Ctx, roleId: string) {
    const role = await RoleRepository.getById(ctx, roleId);
    if (!role) throw new AppError(StatusCodes.NOT_FOUND, rolesResponses.ROLE_NOT_FOUND);
    if (role.type === RoleTypeSchema.enum.default)
      throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.CANNOT_DELETE_DEFAULT_ROLE);
    validateIsSuperAdmin(ctx, [role], SUPER_ADMIN_PERMISSIONS_ERROR);

    const deletedRole = await RoleRepository.delete(ctx, role.id);
    if (!deletedRole) throw new AppError(StatusCodes.NOT_FOUND, rolesResponses.ROLE_NOT_FOUND);
    const message = rolesResponses.ROLE_DELETED;
    return { data: null, message };
  }

  static async getRoleById(ctx: Ctx, roleId: string) {
    const role = await RoleRepository.getById(ctx, roleId);
    if (!role) throw new AppError(StatusCodes.NOT_FOUND, rolesResponses.ROLE_NOT_FOUND);
    return { data: RoleUtils.sanitize(role), message: "Role retrieved" };
  }

  static async validateRoleIds(ctx: Ctx, roleIds: string[]) {
    if (!Array.isArray(roleIds) || roleIds.length === 0)
      throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.INVALID_ROLE_IDS);

    const roles = await RoleRepository.getByIds(ctx, roleIds);

    const foundIds = new Set(roles.map((r) => r.id));
    const invalid = roleIds.filter((id) => !foundIds.has(id));

    if (invalid.length > 0) throw new AppError(StatusCodes.BAD_REQUEST, rolesResponses.INVALID_ROLE_IDS);

    return { data: roles, message: "Roles validated" };
  }
}
