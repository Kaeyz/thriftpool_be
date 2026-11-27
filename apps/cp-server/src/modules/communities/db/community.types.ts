import type { MediaFile } from "@packages/core/types";
import type { Document } from "mongoose";
import type { z } from "zod";
import type { CommunityPlanType, CommunityVisibility } from "../common/community.dto";
import type { CommunitySchema } from "../zod/community.zod";
import type { ISSubscription } from "@/modules/subscriptions/common/subscription.dto";

export type ICommunity = {
  name: string;
  description: string;
  key: string;
  logo: MediaFile;
  isSuspended: boolean;
  visibility: CommunityVisibility;
  planType: CommunityPlanType;
  activeSubscription?: ISSubscription | null;
};

export type ICommunityInput = Partial<Omit<ICommunity, "activeSubscription">>;

export type CommunityDoc = z.infer<typeof CommunitySchema> & Document;
