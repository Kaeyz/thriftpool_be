import { describe, expect, it, vi } from "vitest";
import type { RoleDoc } from "../../db/role.types";
import { RoleUtils } from "../role.utils";

describe("RoleUtils.sanitize", () => {
  it("returns only the public role fields", () => {
    const role = {
      toJSON: vi.fn(() => ({
        id: "r1",
        name: "Admin",
        description: "Admin role",
        key: "admin",
        permissions: ["roles:manage"],
        type: "default",
        createdAt: 1,
        updatedAt: 2,
      })),
    } as unknown as RoleDoc;

    expect(RoleUtils.sanitize(role)).toEqual({
      id: "r1",
      name: "Admin",
      description: "Admin role",
      key: "admin",
      permissions: ["roles:manage"],
      type: "default",
    });
  });
});
