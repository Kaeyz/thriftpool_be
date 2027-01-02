import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommunityInviteRepo } from "../../db/community-invite.repo";
import { CommunityInviteService } from "../community-invite.service";
import { emailService } from "@/lib/helpers/email";
import { CommunityService } from "@/modules/communities";
import { CommunityMemberService } from "@/modules/community-members";
import { NotificationService } from "@/modules/notifications";
import { UserService } from "@/modules/users";

vi.mock("../../db/community-invite.repo");
vi.mock("@/config/keys", () => ({
  getKeys: () => ({ webAppUrl: "https://cp.example", adminAppUrl: "https://admin.example" }),
}));
vi.mock("@/lib/helpers/email", () => ({ emailService: { send: vi.fn() } }));
vi.mock("@/modules/notifications", () => ({ NotificationService: { createNotification: vi.fn() } }));
vi.mock("@/modules/users", () => ({ UserService: { getUserByEmail: vi.fn() } }));
vi.mock("@/modules/communities", () => ({ CommunityService: { getCommunity: vi.fn() } }));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: { createCommunityMember: vi.fn(), getCommunityMembers: vi.fn() },
}));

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
      platformUrl: "https://cp.example",
    });
  });

  it("surfaces a failed invitation email", async () => {
    vi.mocked(UserService.getUserByEmail).mockResolvedValue({ data: null } as never);
    vi.mocked(emailService.send).mockResolvedValue({ status: "failed", data: {} } as never);
    await expect(CommunityInviteService.createNewInvite(ctx, { emailAddress: invite.emailAddress })).rejects.toMatchObject({
      message: "Community invitation email failed",
    });
  });

  it.each(["accepted", "rejected"] as const)("notifies community owners when an invite is %s", async (status) => {
    const processCtx = {
      requestSource: "web-app",
      loggedInUser: { id: "invitee-user", email: { address: invite.emailAddress } },
    } as never;
    vi.mocked(CommunityInviteRepo.getById).mockResolvedValue({
      ...invite,
      community: { id: "community-id", name: "Neighbors" },
      user: { id: "invitee-user" },
      status: "pending",
    } as never);
    vi.mocked(CommunityInviteRepo.update).mockResolvedValue({
      ...invite,
      community: { id: "community-id", name: "Neighbors" },
      user: { id: "invitee-user" },
      status,
    } as never);
    vi.mocked(CommunityMemberService.getCommunityMembers).mockResolvedValue({
      data: { data: [{ user: { id: "owner-user" } }] },
    } as never);
    vi.mocked(CommunityService.getCommunity).mockResolvedValue({
      data: { id: "community-id", name: "Neighbors" },
    } as never);

    await CommunityInviteService.processPendingInvite(processCtx, {
      communityId: "community-id",
      inviteId: "invite-id",
      status,
    });

    expect(NotificationService.createNotification).toHaveBeenCalledWith(
      processCtx,
      expect.objectContaining({
        userId: "owner-user",
        type: `community_invitation_${status}`,
        data: { communityId: "community-id", inviteId: "invite-id", status },
      })
    );
  });
});
