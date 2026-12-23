import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRepo } from "../../db/user.repo";
import { UserService } from "../user.service";
import { UserUtils } from "../user.utils";

vi.mock("../../db/user.repo");
vi.mock("@/lib/helpers/email", () => ({ emailService: { send: vi.fn() } }));
vi.mock("@/lib/file-upload/cloudinary", () => ({ CloudinaryService: {} }));

const ctx = { requestSource: "web-app", loggedInUser: { id: "user-id" } } as never;
const user = { notificationPreference: { inApp: true, email: true, push: true } };

describe("notification preferences", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(UserRepo.getById).mockResolvedValue(user as never);
    vi.mocked(UserRepo.update).mockResolvedValue(user as never);
    vi.spyOn(UserUtils, "validateUser").mockImplementation((value) => value as never);
    vi.spyOn(UserUtils, "sanitize").mockReturnValue(user as never);
  });

  it("preserves push when an older client omits it", async () => {
    await UserService.updateMyNotificationPreference(ctx, { inApp: false, email: true });
    expect(UserRepo.update).toHaveBeenCalledWith(ctx, "user-id", {
      notificationPreference: { inApp: false, email: true, push: true },
    });
  });

  it("allows clients to explicitly disable push", async () => {
    await UserService.updateMyNotificationPreference(ctx, { inApp: true, email: false, push: false });
    expect(UserRepo.update).toHaveBeenCalledWith(ctx, "user-id", {
      notificationPreference: { inApp: true, email: false, push: false },
    });
  });
});
