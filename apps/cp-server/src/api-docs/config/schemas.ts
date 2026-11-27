import { HttpResponseSchema } from "@packages/core/validation";
import { z } from "zod";
import { AdminAppAuthSchemas } from "@/modules/auth/api/auth.admin-schema";
import { WebAppAuthSchemas } from "@/modules/auth/api/auth.web-schema";
import { WebAppBankAccountHistorySchemas } from "@/modules/bank-account-history/api/bank-account-history.schema";
import { WebAppBankAccountSchemas } from "@/modules/bank-accounts/api/bank-account.schema";
import { WebAppCommunitySchemas } from "@/modules/communities/api/community.schema";
import { WebAppCommunityInviteSchemas } from "@/modules/community-invites/api/community-invite.schema";
import { WebAppCommunityMemberSchemas } from "@/modules/community-members/api/community-member.schema";
import { WebAppPoolInvoiceSchemas } from "@/modules/pool-invoices/api/pool-invoice.schema";
import { WebAppPoolSchemas } from "@/modules/pools/api/pool.schema";
import { AdminAppPricingPlanSchemas, WebAppPricingPlanSchemas } from "@/modules/pricing-plans/api/pricing-plan.schema";
import { AdminAppRoleSchemas } from "@/modules/roles/api/role.admin-schema";
import { AdminAppSubscriptionSchemas, WebAppSubscriptionSchemas } from "@/modules/subscriptions/api/subscription.schema";
import { WebAppTransactionSchemas } from "@/modules/transactions/api/transaction.schema";
import { AdminAppUserSchemas } from "@/modules/users/api/user.admin-schema";
import { WebAppUserSchemas } from "@/modules/users/api/user.web-schema";
import { AdminAppUtilsSchemas } from "@/modules/utils/api/utils.admin-schema";
import { WebAppUtilsSchemas } from "@/modules/utils/api/utils.web-schema";

const CommonSchema = {
  HttpRes: z.toJSONSchema(HttpResponseSchema(null)),
};

export const webAppSchemas = {
  ...CommonSchema,
  ...WebAppAuthSchemas,
  ...WebAppUserSchemas,
  ...WebAppBankAccountSchemas,
  ...WebAppBankAccountHistorySchemas,
  ...WebAppCommunitySchemas,
  ...WebAppCommunityInviteSchemas,
  ...WebAppCommunityMemberSchemas,
  ...WebAppPoolInvoiceSchemas,
  ...WebAppPoolSchemas,
  ...WebAppPricingPlanSchemas,
  ...WebAppSubscriptionSchemas,
  ...WebAppUtilsSchemas,
  ...WebAppTransactionSchemas,
};

export const adminAppSchemas = {
  ...CommonSchema,
  ...AdminAppAuthSchemas,
  ...AdminAppUserSchemas,
  ...AdminAppUtilsSchemas,
  ...AdminAppRoleSchemas,
  ...AdminAppPricingPlanSchemas,
  ...AdminAppSubscriptionSchemas,
};
