import { afterEach, describe, expect, it, vi } from "vitest";
import { CommunityMember } from "../community-member.model";
import { CommunityMemberRepo } from "../community-member.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

describe("CommunityMemberRepo", () => {
  afterEach(() => vi.restoreAllMocks());

  it("finds an active member by community and member ID using the session", async () => {
    const find = vi.spyOn(CommunityMember, "findOne").mockResolvedValue(null as never);
    const ctx = { session: {} } as Ctx;
    await CommunityMemberRepo.getActiveByIdInCommunity(ctx, "community-1", "member-1");
    expect(find).toHaveBeenCalledWith(
      { _id: "member-1", community: "community-1", status: "active" },
      {},
      { session: ctx.session }
    );
  });
});
