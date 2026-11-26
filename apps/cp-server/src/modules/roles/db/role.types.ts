import type { Document } from "mongoose";
import type * as z from "zod";
import type { RoleSchema, RoleTypeSchema } from "../common/role.zod";

export type RoleType = z.infer<typeof RoleTypeSchema>;

export interface IRole {
  name: string;
  description: string;
  permissions: string[];
  type: RoleType;
  key?: string;
}

export type IRoleInput = Partial<IRole>;

export type RoleDoc = z.infer<typeof RoleSchema> & Document;
