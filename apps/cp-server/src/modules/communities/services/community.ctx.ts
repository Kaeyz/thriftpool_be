import { AppError, StatusCodes } from "@packages/core/res-config";
import type { CommunityContextOptions } from "../common/community.dto";
import type { AuthorizeRoleRes, Ctx } from "@/lib/ctx/ctx.types";
import { CommunityService } from "@/modules/communities";
import { CommunityMemberService } from "@/modules/community-members";

export const validateCommunitySubscription = (ctx: Ctx, options?: CommunityContextOptions) => {
  const community = ctx.community;
  if (!community) throw new AppError(StatusCodes.INVALID_INPUT, "Invalid Community key");
  if (community.planType === "paid" && community.activeSubscription?.status !== "active" && !options?.allowInactiveSubscription) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Active community subscription is required");
  }
  return ctx;
};

export const validateCommunity = async (ctx: Ctx, communityKey?: string, options?: CommunityContextOptions) => {
  if (!communityKey) throw new AppError(StatusCodes.INVALID_INPUT, "Community Key is required in header");
  const { data: community } = await CommunityService.getCommunityByKey(ctx, communityKey);
  if (!community) throw new AppError(StatusCodes.INVALID_INPUT, "Invalid Community key");

  ctx.community = community;
  validateCommunitySubscription(ctx, options);
  return ctx;
};

export const validateCommunityRole = async (ctx: Ctx, roles: string[]) => {
  const community = ctx.community;
  let res: AuthorizeRoleRes = { isAuthorized: true };
  if (!community) throw new AppError(StatusCodes.INVALID_INPUT, "Invalid Community key");
  const { data: member } = await CommunityMemberService.getCommunityMemberByUserId(ctx, {
    communityId: community.id,
    userId: ctx?.loggedInUser?.id || "",
  });

  if (!member) {
    const err = new AppError(StatusCodes.UNAUTHORIZED, "User not a member of community");
    res = { isAuthorized: false, err };
  }

  if (member && member.status !== "active") {
    const err = new AppError(StatusCodes.UNAUTHORIZED, "Active community membership is required");
    return { isAuthorized: false, err };
  }

  if (member) ctx.communityMember = member;
  if (member && !roles.includes(member.role)) {
    const err = new AppError(StatusCodes.UNAUTHORIZED, "User not authorized for operation");
    res = { isAuthorized: false, err };
  }
  return res;
};
