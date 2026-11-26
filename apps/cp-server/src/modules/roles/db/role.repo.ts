import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import { transformIds } from "@packages/core/validation";
import type { GetRolesQuery, IPRole } from "../common/role.dto";
import { IPRoleSchema, RoleTypeSchema } from "../common/role.zod";
import { Role } from "./role";
import type { IRoleInput, RoleDoc } from "./role.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class RoleRepository {
  static async create(ctx: Ctx, newRole: IRoleInput): Promise<RoleDoc | null> {
    return new Role(newRole).save({ session: ctx?.session }) as unknown as RoleDoc;
  }

  static async getDefaultRoles(ctx: Ctx): Promise<IPRole[]> {
    const sort = buildSortObject();
    return Role.find<IPRole>({ type: RoleTypeSchema.enum.default }, {}, { session: ctx?.session })
      .select(parseSelectFromSchema(IPRoleSchema))
      .sort(sort);
  }

  static async getByIds(ctx: Ctx, ids: string[]): Promise<IPRole[]> {
    const sort = buildSortObject();
    return Role.find<IPRole>({ _id: { $in: transformIds(ids) } }, {}, { session: ctx?.session })
      .select(parseSelectFromSchema(IPRoleSchema))
      .sort(sort);
  }

  static async getByKey(ctx: Ctx, key: string): Promise<RoleDoc | null> {
    return Role.findOne({ key }, {}, { session: ctx?.session });
  }

  static async getById(ctx: Ctx, id: string): Promise<RoleDoc | null> {
    return Role.findById(id, {}, { session: ctx?.session });
  }

  static async countAll(ctx: Ctx): Promise<number> {
    return Role.countDocuments({}, { session: ctx?.session });
  }

  static async update(ctx: Ctx, id: string, roleData: IRoleInput): Promise<RoleDoc | null> {
    return Role.findByIdAndUpdate(id, roleData, { new: true, session: ctx?.session });
  }

  static async delete(ctx: Ctx, id: string): Promise<RoleDoc | null> {
    return Role.findByIdAndDelete(id, { session: ctx?.session });
  }

  static async getAll(ctx: Ctx, query: GetRolesQuery) {
    const { search, type, sortKey, sortDir } = query;

    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);

    const queryObject: Record<string, unknown> = {};

    if (search) queryObject.$text = { $search: search };
    if (type) queryObject.type = type;

    const countQuery = Role.countDocuments(queryObject, { session: ctx?.session });
    const dataQuery = Role.find<IPRole>(queryObject, null, { session: ctx?.session })
      .select(parseSelectFromSchema(IPRoleSchema))
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const [data, count] = await Promise.all([dataQuery, countQuery]);

    return {
      data,
      count,
      page,
      limit,
    };
  }
}
