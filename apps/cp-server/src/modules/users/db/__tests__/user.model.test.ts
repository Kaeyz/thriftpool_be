import { model, Types } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { User } from "../user.model";
import { ROLES } from "@/lib/definitions";
import "@/modules/roles";
import { UserUtils } from "@/modules/users/services/user.utils";
import { IPUserSchema, ISUserSchema } from "@/modules/users/zod/user.zod";

const Role = model(ROLES);

describe("User role auto-population", () => {
  afterEach(() => vi.restoreAllMocks());

  it("populates selected roles with the role response fields", async () => {
    const roleId = new Types.ObjectId();
    vi.spyOn(User.collection, "findOne").mockResolvedValueOnce({
      _id: new Types.ObjectId(),
      roles: [roleId],
    } as never);
    const findRoles = vi.spyOn(Role.collection, "find").mockReturnValueOnce({
      toArray: async () => [
        { _id: roleId, name: "Admin", description: "Admin role", key: "admin", type: "custom", permissions: ["read"] },
      ],
    } as never);

    const user = await User.findOne({});

    expect(findRoles).toHaveBeenCalledOnce();
    expect(user?.toJSON().roles).toEqual([
      expect.objectContaining({ id: roleId.toString(), name: "Admin", permissions: ["read"] }),
    ]);
  });

  describe("user profile photo", () => {
    it("allows an absent photo but rejects an incomplete one", () => {
      expect(new User({}).validateSync()).toBeUndefined();
      const user = new User({ profilePhoto: { fileId: "file-1", fileName: "photo.png" } });
      expect(Object.keys(user.validateSync()?.errors ?? {})).toContain("profilePhoto");
    });

    it("populates the photo using the asset reference projection", async () => {
      const asset = model("assets");
      const assetId = new Types.ObjectId();
      const photo = { provider: "cloudinary", fileName: "photo.png", filePath: "photo", url: "https://example.com/photo.png" };
      vi.spyOn(User.collection, "findOne").mockResolvedValueOnce({ _id: new Types.ObjectId(), profilePhoto: assetId });
      const findAsset = vi.spyOn(asset.collection, "find").mockReturnValueOnce({
        toArray: async () => [{ _id: assetId, ...photo }],
      } as never);

      const user = await User.findOne({}).select({ profilePhoto: 1 });

      expect(findAsset).toHaveBeenCalledWith(
        { _id: expect.objectContaining({ $in: [assetId] }) },
        expect.objectContaining({ projection: { id: 1, provider: 1, fileName: 1, filePath: 1, url: 1 } })
      );
      expect(user?.toJSON().profilePhoto).toEqual({ id: assetId.toString(), ...photo });
    });

    it("defaults the push preference for existing users", () => {
      const user = User.hydrate({ _id: new Types.ObjectId(), notificationPreference: { inApp: true, email: true } });
      expect(user.notificationPreference).toMatchObject({ inApp: true, email: true, push: false });
    });
  });

  describe("pending admin names", () => {
    it("omits names until onboarding and permits their absence in user response schemas", () => {
      const user = new User({ userType: "admin", email: { address: "admin@example.com", isVerified: false } });
      const response = UserUtils.sanitize(user as never);

      expect(response).not.toHaveProperty("firstName");
      expect(response).not.toHaveProperty("lastName");
      for (const schema of [IPUserSchema, ISUserSchema]) {
        expect(schema.shape.firstName.safeParse(undefined).success).toBe(true);
        expect(schema.shape.lastName.safeParse(undefined).success).toBe(true);
      }
    });
  });

  it("skips population when roles are excluded from a projection", async () => {
    vi.spyOn(User.collection, "findOne").mockResolvedValueOnce({
      _id: new Types.ObjectId(),
      firstName: "User",
      roles: [new Types.ObjectId()],
    } as never);
    const findRoles = vi.spyOn(Role.collection, "find");

    const query = User.findOne({}).select({ firstName: 1 });
    await query;

    expect(query.getPopulatedPaths()).not.toContain("roles");
    expect(findRoles).not.toHaveBeenCalled();
  });

  it.each(["find", "findOneAndUpdate"] as const)("populates roles for %s queries", async (operation) => {
    const roleId = new Types.ObjectId();
    const document = { _id: new Types.ObjectId(), roles: [roleId] };
    vi.spyOn(Role.collection, "find").mockReturnValue({
      toArray: async () => [{ _id: roleId, name: "Admin", permissions: ["read"] }],
    } as never);

    if (operation === "find") {
      vi.spyOn(User.collection, "find").mockReturnValueOnce({ toArray: async () => [document] } as never);
      const users = await User.find({});
      expect(users[0]?.toJSON().roles[0]).toEqual(expect.objectContaining({ id: roleId.toString(), name: "Admin" }));
    } else {
      vi.spyOn(User.collection, "findOneAndUpdate").mockResolvedValueOnce(document as never);
      const user = await User.findOneAndUpdate({}, { firstName: "New" }, { new: true });
      expect(user?.toJSON().roles[0]).toEqual(expect.objectContaining({ id: roleId.toString(), name: "Admin" }));
    }
  });
});
