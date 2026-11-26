import type { ObjectId } from "mongoose";
import { Types } from "mongoose";
import type { RoleDoc } from "../db/role.types";
import type { IPRole, ISRole } from "./role.dto";
import { RoleTypeSchema } from "./role.zod";
import { adminPortalDefaultPermission } from "@/lib/permissions/admin-portal";

export const mockedDbRole = {
  _id: new Types.ObjectId("507f191e810c19729de860eb") as unknown as ObjectId,
  id: "507f191e810c19729de860eb",
  name: "System Admin",
  description: "Admin System admin role",
  type: RoleTypeSchema.enum.default,
  key: "system-admin-role",
  permissions: [adminPortalDefaultPermission.systemAdmin],
  createdAt: 0,
  updatedAt: 0,
} as unknown as RoleDoc;

export const mockSanitizedRole: ISRole = {
  id: mockedDbRole.id,
  name: mockedDbRole.name,
  description: mockedDbRole.description,
  type: mockedDbRole.type,
  key: mockedDbRole.key,
  permissions: mockedDbRole.permissions,
};

export const populatedMockedRoleData: IPRole = mockSanitizedRole;
