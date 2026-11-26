import { formatZodErrors } from "@packages/core/validation";
import * as z from "zod";

export const PermissionSchema = z.object({
  label: z.string(),
  description: z.string(),
  code: z.string().regex(/^[a-z]+:[a-z]+:(\*|[a-z]+)$/, "Invalid permission code format. Expected <module>:<resource>:<action>"),
});

export const PermissionSectionSchema = z.array(PermissionSchema);
export const PermissionRegisterSchema = z.record(z.string(), PermissionSectionSchema);

export type Permission = z.infer<typeof PermissionSchema>;
export type PermissionSection = z.infer<typeof PermissionSectionSchema>;
export type PermissionRegister = z.infer<typeof PermissionRegisterSchema>;

export function createPermission(input: Permission): Permission {
  try {
    return PermissionSchema.parse(input);
  } catch (error) {
    if (error instanceof z.ZodError) throw formatZodErrors(error);
    throw error;
  }
}
