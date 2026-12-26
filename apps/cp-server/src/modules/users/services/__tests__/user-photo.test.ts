import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRepo } from "../../db/user.repo";
import { UserService } from "../user.service";
import { UserUtils } from "../user.utils";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { CloudinaryService } from "@/lib/file-upload/cloudinary";
import { AssetService } from "@/modules/assets";

vi.mock("../../db/user.repo");
vi.mock("../user.utils");
vi.mock("@/lib/file-upload/cloudinary", () => ({ CloudinaryService: { deleteImage: vi.fn() } }));
vi.mock("@/modules/assets", () => ({ AssetService: { removeUploadUsage: vi.fn() } }));
vi.mock("@/lib/helpers/email", () => ({ emailService: { send: vi.fn() } }));

const ctx: Ctx = { requestSource: "admin-app", loggedInUser: { id: "user-id" } as never };
const user = {
  id: "user-id",
  profilePhoto: {
    id: "asset-id",
    provider: "cloudinary",
    filePath: "photo-id",
    fileName: "photo.png",
    url: "https://example.com/photo",
  },
};

describe("profile photo removal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(UserUtils.validateUser).mockImplementation((value) => value as never);
    vi.mocked(UserRepo.getById).mockResolvedValue(user as never);
    vi.mocked(UserRepo.update).mockResolvedValue({ ...user, profilePhoto: null } as never);
    vi.mocked(UserUtils.sanitize).mockReturnValue({ id: "user-id", profilePhoto: null } as never);
    vi.mocked(AssetService.removeUploadUsage).mockResolvedValue({ data: null, message: "Asset usage not found" });
  });

  it("deletes the storage object before clearing the profile", async () => {
    await expect(UserService.removeMyPicture(ctx)).resolves.toMatchObject({ data: { profilePhoto: null } });
    expect(CloudinaryService.deleteImage).toHaveBeenCalledWith("photo-id");
    expect(UserRepo.update).toHaveBeenCalledWith(ctx, "user-id", { profilePhoto: null });
    expect(AssetService.removeUploadUsage).toHaveBeenCalledWith(ctx, "photo-id", {
      entityName: "user",
      entityId: "user-id",
      useCase: "profile",
    });
    expect(vi.mocked(CloudinaryService.deleteImage).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(UserRepo.update).mock.invocationCallOrder[0]
    );
  });

  it("does not clear the profile when storage deletion fails", async () => {
    vi.mocked(CloudinaryService.deleteImage).mockRejectedValueOnce(new Error("storage unavailable"));
    await expect(UserService.removeMyPicture(ctx)).rejects.toThrow("storage unavailable");
    expect(UserRepo.update).not.toHaveBeenCalled();
    expect(AssetService.removeUploadUsage).not.toHaveBeenCalled();
  });

  it("handles absent photos and rejects photos without a storage ID", async () => {
    vi.mocked(UserRepo.getById).mockResolvedValueOnce({ id: "user-id", profilePhoto: null } as never);
    await UserService.removeMyPicture(ctx);
    expect(CloudinaryService.deleteImage).not.toHaveBeenCalled();
    vi.mocked(UserRepo.update).mockClear();
    vi.mocked(UserRepo.getById).mockResolvedValueOnce({
      id: "user-id",
      profilePhoto: { url: "https://example.com/photo" },
    } as never);
    await expect(UserService.removeMyPicture(ctx)).rejects.toMatchObject({ message: "Profile photo has no storage ID" });
    expect(UserRepo.update).not.toHaveBeenCalled();
  });
});
