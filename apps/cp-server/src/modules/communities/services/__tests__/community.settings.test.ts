import { CurrencyCode } from "@packages/core/enums";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommunityInput } from "../../common/community.dto";
import { CommunityRepo } from "../../db/community.repo";
import { CommunityService } from "../community.service";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { CommunityMemberService } from "@/modules/community-members";

vi.mock("../../db/community.repo", () => ({
  CommunityRepo: { getByKey: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("../community.utils", () => ({
  CommunityUtils: { sanitize: (community: unknown) => community, validateCommunity: vi.fn() },
}));
vi.mock("@/modules/community-members", () => ({
  CommunityMemberService: { getCommunityMembers: vi.fn(), createCommunityMember: vi.fn() },
}));

const ctx: Ctx = { requestSource: "web-app" };
const input: CommunityInput = {
  name: "Community",
  key: "community",
  description: "Description",
  visibility: "private",
};
const settings = { supportedCurrencies: [CurrencyCode.NGN, CurrencyCode.USD] };

describe("community currency settings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(CommunityRepo.getByKey).mockResolvedValue(null);
    vi.mocked(CommunityRepo.getById).mockResolvedValue({ id: "community-id", key: input.key } as never);
    vi.mocked(CommunityRepo.create).mockResolvedValue({ id: "community-id" } as never);
    vi.mocked(CommunityRepo.update).mockResolvedValue({ id: "community-id" } as never);
    vi.mocked(CommunityMemberService.getCommunityMembers).mockResolvedValue({ data: { data: [] } } as never);
  });

  it("passes selected currencies when creating a community", async () => {
    await CommunityService.createCommunity(ctx, { ...input, settings });
    expect(CommunityRepo.create).toHaveBeenCalledWith(ctx, expect.objectContaining({ settings }));
  });

  it("updates settings when provided and preserves them when omitted", async () => {
    await CommunityService.updateCommunity(ctx, "community-id", { ...input, settings });
    expect(CommunityRepo.update).toHaveBeenLastCalledWith(ctx, "community-id", expect.objectContaining({ settings }));

    await CommunityService.updateCommunity(ctx, "community-id", input);
    expect(CommunityRepo.update).toHaveBeenLastCalledWith(
      ctx,
      "community-id",
      expect.not.objectContaining({ settings: expect.anything() })
    );
  });
});
