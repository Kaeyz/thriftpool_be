import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommunityInviteRepo } from "../../db/community-invite.repo";
import { CommunityInviteService } from "../community-invite.service";
import { emailService } from "@/lib/helpers/email";
import { NotificationService } from "@/modules/notifications";
import { UserService } from "@/modules/users";

vi.mock("../../db/community-invite.repo");
vi.mock("@/config/keys", () => ({ getKeys: () => ({ webAppUrl: "https://app.example" }) }));
vi.mock("@/lib/helpers/email", () => ({ emailService: { send: vi.fn() } }));
vi.mock("@/modules/notifications", () => ({ NotificationService: { createNotification: vi.fn() } }));
vi.mock("@/modules/users", () => ({ UserService: { getUserByEmail: vi.fn() } }));
vi.mock("@/modules/communities", () => ({ CommunityService: {} }));
vi.mock("@/modules/community-members", () => ({ CommunityMemberService: {} }));

const ctx = { requestSource: "web-app", community: { id: "community-id", name: "Neighbors" } } as never;
const invite = { id: "invite-id", emailAddress: "member@example.com", toJSON: () => ({ id: "invite-id" }) };

describe("community invitation notifications", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(CommunityInviteRepo.getByEmail).mockResolvedValue(null);
    vi.mocked(CommunityInviteRepo.create).mockResolvedValue(invite as never);
  });

  it("notifies a registered invitee rather than sending a direct email", async () => {
    vi.mocked(UserService.getUserByEmail).mockResolvedValue({ data: { id: "user-id" } } as never);
    await CommunityInviteService.createNewInvite(ctx, { emailAddress: invite.emailAddress });
    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({
        userId: "user-id",
        namespace: "web-app",
        type: "community_invitation",
        data: { communityId: "community-id", inviteId: "invite-id" },
      })
    );
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it("sends the invitation email to an unregistered invitee", async () => {
    vi.mocked(UserService.getUserByEmail).mockResolvedValue({ data: null } as never);
    vi.mocked(emailService.send).mockResolvedValue({ status: "success", data: null });
    await CommunityInviteService.createNewInvite(ctx, { emailAddress: invite.emailAddress });
    expect(NotificationService.createNotification).not.toHaveBeenCalled();
    expect(emailService.send).toHaveBeenCalledWith("MembersInvite", invite.emailAddress, {
      communityName: "Neighbors",
      platformUrl: "https://app.example",
    });
  });

  it("surfaces a failed invitation email", async () => {
    vi.mocked(UserService.getUserByEmail).mockResolvedValue({ data: null } as never);
    vi.mocked(emailService.send).mockResolvedValue({ status: "failed", data: {} } as never);
    await expect(CommunityInviteService.createNewInvite(ctx, { emailAddress: invite.emailAddress })).rejects.toMatchObject({
      message: "Community invitation email failed",
    });
  });
});
