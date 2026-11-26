import type { RoleDoc } from "../db/role.types";
import type { IPRole, ISRole } from "./role.dto";
import { ISRoleSchema } from "./role.zod";

export class RoleUtils {
  static getRoleKey(roleName: string) {
    return roleName.toLowerCase().split(" ").join("_");
  }

  static sanitize(role: RoleDoc | IPRole): ISRole {
    const obj = "toJSON" in role ? role.toJSON() : role;
    return ISRoleSchema.parse(obj);
  }
}
