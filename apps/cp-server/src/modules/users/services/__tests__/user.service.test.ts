import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRepo } from "../../db/user.repo";
import { UserService } from "../user.service";
import { adminEmailService, emailService } from "@/lib/helpers/email";

vi.mock("../../db/user.repo", () => ({ UserRepo: { getByEmail: vi.fn(), update: vi.fn() } }));
vi.mock("@packages/core/token", () => ({
  comparePassword: vi.fn(),
  generateTokenAndExpiry: vi.fn(() => ({ value: "reset-token", expiry: Date.now() + 60_000 })),
  hashPassword: vi.fn(),
}));
vi.mock("@/lib/file-upload/cloudinary", () => ({ CloudinaryService: { deleteImage: vi.fn(), upload: vi.fn() } }));
vi.mock("@/modules/assets", () => ({ AssetService: { removeUploadUsage: vi.fn() } }));
vi.mock("@/lib/helpers/email", () => ({
  adminEmailService: { send: vi.fn() },
  emailService: { send: vi.fn() },
}));

const user = {
  id: "user-id",
  email: { address: "person@example.com" },
  token: { value: "reset-token" },
};

describe("UserService.initiateForgot", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(UserRepo.getByEmail).mockResolvedValue(user as never);
    vi.mocked(UserRepo.update).mockResolvedValue(user as never);
    vi.mocked(emailService.send).mockResolvedValue({ status: "success", data: null } as never);
    vi.mocked(adminEmailService.send).mockResolvedValue({ status: "success", data: null } as never);
  });

  it("sends admin password resets with the admin email template", async () => {
    await UserService.initiateForgot({ requestSource: "admin-app" }, user.email.address);

    expect(adminEmailService.send).toHaveBeenCalledWith("forgotPassword", user.email.address, {
      name: "there",
      token: "reset-token",
    });
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it("keeps member password resets on the member email template", async () => {
    await UserService.initiateForgot({ requestSource: "web-app" }, user.email.address);

    expect(emailService.send).toHaveBeenCalledWith("forgotPassword", user.email.address, {
      name: "there",
      token: "reset-token",
    });
    expect(adminEmailService.send).not.toHaveBeenCalled();
  });
});
