import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminDefaultRoleData } from "../../common/role.const";
import * as roleResponses from "../../common/role.res";
import { RoleUtils } from "../../common/role.utils";
import { RoleRepository } from "../../db/role.repo";
import type { RoleDoc } from "../../db/role.types";
import { AdminRoleService } from "../admin-role.service";
import type { Ctx } from "@/lib/ctx/ctx.types";

vi.mock("../../db/role.repo");
vi.mock("../../common/role.utils");

const ctx: Ctx = { requestSource: "system" };

describe("AdminRoleService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(RoleUtils.sanitize).mockReturnValue({ id: "role-id" } as never);
  });

  it("returns an existing admin default role", async () => {
    const role = { id: "role-id", key: adminDefaultRoleData.key };
    vi.mocked(RoleRepository.getDefaultRoles).mockResolvedValueOnce([role] as never);

    await expect(AdminRoleService.getDefaultAdminRole(ctx)).resolves.toEqual({
      data: { id: "role-id" },
      message: "Default admin role retrieved",
    });
    expect(RoleRepository.create).not.toHaveBeenCalled();
  });

  it("creates the default role when missing", async () => {
    vi.mocked(RoleRepository.getDefaultRoles).mockResolvedValueOnce([]);
    vi.mocked(RoleRepository.create).mockResolvedValueOnce({ key: adminDefaultRoleData.key } as RoleDoc);

    await expect(AdminRoleService.getDefaultAdminRole(ctx)).resolves.toEqual({
      data: { id: "role-id" },
      message: roleResponses.ROLE_CREATED,
    });
    expect(RoleRepository.create).toHaveBeenCalledWith(ctx, adminDefaultRoleData);
  });
});
