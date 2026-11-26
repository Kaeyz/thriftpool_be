import { describe, expect, it } from "vitest";
import { getRoleSchema } from "../role";
import { ROLES } from "@/lib/definitions";

describe("Role model", () => {
  it("registers the role model with the shared collection name and schema", () => {
    const Role = getRoleSchema();
    expect(Role.modelName).toBe(ROLES);
    expect(Role.schema.path("name")).toBeDefined();
    expect(Role.schema.path("permissions")).toBeDefined();
    expect(Role.schema.path("createdAt")).toBeDefined();
    expect(Role.schema.path("updatedAt")).toBeDefined();
  });
});
