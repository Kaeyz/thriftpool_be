import { AppError, StatusCodes } from "@packages/core/res-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockSanitizedRole, mockedDbRole } from "../../common/role.mock";
import * as roleResponses from "../../common/role.res";
import { RoleUtils } from "../../common/role.utils";
import { RoleRepository } from "../../db/role.repo";
import type { RoleDoc } from "../../db/role.types";
import { RoleService } from "../role.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { expectAppError } from "@/lib/helpers/test";

vi.mock("../../db/role.repo");

const ctx: Ctx = { requestSource: "system" };
const input = {
  name: "Operations Team",
  description: "Operations access",
  permissions: ["roles:read"],
};
const customRole = { ...mockedDbRole, type: "custom" } as unknown as RoleDoc;

describe("RoleService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.spyOn(RoleUtils, "sanitize");
  });

  it("creates a custom role using a normalized key", async () => {
    vi.mocked(RoleRepository.getByKey).mockResolvedValueOnce(null);
    vi.mocked(RoleRepository.create).mockResolvedValueOnce(mockedDbRole);
    vi.mocked(RoleUtils.sanitize).mockReturnValueOnce(mockSanitizedRole);

    await expect(RoleService.createCustomRole(ctx, input)).resolves.toEqual({
      data: mockSanitizedRole,
      message: roleResponses.ROLE_CREATED,
    });
    expect(RoleRepository.create).toHaveBeenCalledWith(ctx, {
      ...input,
      key: "operations_team",
      type: "custom",
    });
  });

  it("rejects a duplicate role key", async () => {
    vi.mocked(RoleRepository.getByKey).mockResolvedValueOnce(mockedDbRole);

    await expectAppError(
      () => RoleService.createCustomRole(ctx, input),
      new AppError(StatusCodes.BAD_REQUEST, roleResponses.ROLE_WITH_NAME_EXIST)
    );
    expect(RoleRepository.create).not.toHaveBeenCalled();
  });

  it("returns paginated roles with a message", async () => {
    const page = { data: [], count: 0, page: 1, limit: 10 };
    vi.mocked(RoleRepository.getAll).mockResolvedValueOnce(page);
    await expect(RoleService.getRoles(ctx, {})).resolves.toEqual({ data: page, message: "Roles retrieved" });
  });

  it("prevents editing default roles", async () => {
    vi.mocked(RoleRepository.getById).mockResolvedValueOnce(mockedDbRole);

    await expectAppError(
      () => RoleService.updateCustomRole(ctx, "role-id", input),
      new AppError(StatusCodes.BAD_REQUEST, roleResponses.CANNOT_EDIT_DEFAULT_ROLE)
    );
    expect(RoleRepository.update).not.toHaveBeenCalled();
  });

  it("rejects a name already used by another role", async () => {
    vi.mocked(RoleRepository.getById).mockResolvedValueOnce({ ...customRole, name: "Old name" } as unknown as RoleDoc);
    vi.mocked(RoleRepository.getByKey).mockResolvedValueOnce({ ...customRole, id: "another-role" } as unknown as RoleDoc);

    await expectAppError(
      () => RoleService.updateCustomRole(ctx, "role-id", input),
      new AppError(StatusCodes.BAD_REQUEST, roleResponses.ROLE_WITH_NAME_EXIST)
    );
    expect(RoleRepository.update).not.toHaveBeenCalled();
  });

  it("deletes custom roles without depending on another module", async () => {
    vi.mocked(RoleRepository.getById).mockResolvedValueOnce(customRole);
    vi.mocked(RoleRepository.delete).mockResolvedValueOnce(customRole);

    await expect(RoleService.deleteCustomRole(ctx, customRole.id)).resolves.toEqual({
      data: null,
      message: roleResponses.ROLE_DELETED,
    });
    expect(RoleRepository.delete).toHaveBeenCalledWith(ctx, customRole.id);
  });

  it("does not delete default roles", async () => {
    vi.mocked(RoleRepository.getById).mockResolvedValueOnce(mockedDbRole);

    await expectAppError(
      () => RoleService.deleteCustomRole(ctx, mockedDbRole.id),
      new AppError(StatusCodes.BAD_REQUEST, roleResponses.CANNOT_DELETE_DEFAULT_ROLE)
    );
    expect(RoleRepository.delete).not.toHaveBeenCalled();
  });

  it("rejects role ID lists when any role is missing", async () => {
    vi.mocked(RoleRepository.getByIds).mockResolvedValueOnce([{ id: "a" }] as never);

    await expectAppError(
      () => RoleService.validateRoleIds(ctx, ["a", "b"]),
      new AppError(StatusCodes.BAD_REQUEST, roleResponses.INVALID_ROLE_IDS)
    );
  });

  it("prevents non-super admins from granting or changing super-admin permissions", async () => {
    const adminCtx: Ctx = { requestSource: "admin-app", loggedInUser: { roles: [] } as never };
    const privileged = { ...input, permissions: ["sys:adm:*"] };
    await expect(RoleService.createCustomRole(adminCtx, privileged)).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    vi.mocked(RoleRepository.getById).mockResolvedValueOnce(customRole);
    await expect(RoleService.updateCustomRole(adminCtx, "role-id", privileged)).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    vi.mocked(RoleRepository.getById).mockResolvedValueOnce({ ...customRole, permissions: ["sys:adm:*"] } as RoleDoc);
    await expect(RoleService.deleteCustomRole(adminCtx, "role-id")).rejects.toMatchObject({
      errorCode: StatusCodes.UNAUTHORIZED,
    });
    expect(RoleRepository.update).not.toHaveBeenCalled();
    expect(RoleRepository.delete).not.toHaveBeenCalled();
  });
});
