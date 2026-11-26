import type * as z from "zod";
import type { IPRoleSchema, ISRoleSchema, RoleInputSchema, RolesQueryInputSchema } from "./role.zod";

export type ISRole = z.infer<typeof ISRoleSchema>;
export type IPRole = z.infer<typeof IPRoleSchema>;
export type RoleInput = z.infer<typeof RoleInputSchema>;

export type GetRolesQuery = z.infer<typeof RolesQueryInputSchema>;
