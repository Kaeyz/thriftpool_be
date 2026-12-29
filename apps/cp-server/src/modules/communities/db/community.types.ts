import type { Document } from "mongoose";
import type { z } from "zod";
import type { CommunityPlanType, CommunitySettings, CommunityVisibility } from "../common/community.dto";
import type { CommunitySchema } from "../zod/community.zod";
import type { ISSubscription } from "@/modules/subscriptions/common/subscription.dto";

export type ICommunity = {
  name: string;
  description: string;
  key: string;
  logo?: string;
  isSuspended: boolean;
  visibility: CommunityVisibility;
  planType: CommunityPlanType;
  settings: CommunitySettings;
  activeSubscription?: ISSubscription | null;
};

export type ICommunityInput = Partial<Omit<ICommunity, "activeSubscription">>;

export type CommunityDoc = z.infer<typeof CommunitySchema> & Document;
