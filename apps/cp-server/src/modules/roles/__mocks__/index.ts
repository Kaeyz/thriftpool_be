import { vi } from "vitest";

export class RoleService {
  static validateRoleIds = vi.fn();
}

export class AdminRoleService {
  static getDefaultAdminRole = vi.fn(() => Promise.resolve({ id: "admin-role" }));
}
