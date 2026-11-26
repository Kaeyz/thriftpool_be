import { FieldSchemas } from "@packages/core/field-schema";
import { LimitInputSchema, PageInputSchema, SortDirectionSchema } from "@packages/core/zod-schemas";
import * as z from "zod";

export const RoleTypeSchema = z.enum(["default", "custom"]);

export const RoleSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  key: z.string(),
  permissions: z.array(z.string()),
  type: RoleTypeSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const ISRoleSchema = RoleSchema.omit({ createdAt: true, updatedAt: true });

export const IPRoleSchema = ISRoleSchema;

export const RoleInputSchema = z.object({
  name: FieldSchemas.nameSchema("Name"),
  permissions: z.array(z.string(), { message: "Permissions is required" }),
  description: FieldSchemas.textSchema("Description", { max: 30 }),
});

export const RolesQueryResponse = z.object({
  data: z.array(IPRoleSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});

const RoleSortKeySchema = z.enum(["name", "createdAt"]);
export const RolesQueryInputSchema = z.object({
  search: FieldSchemas.textSchema("search").optional(),
  page: PageInputSchema,
  limit: LimitInputSchema,
  type: FieldSchemas.enumSelectSchema("Type", RoleTypeSchema).optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", RoleSortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});
