import { AccountType } from "@packages/core/enums";
import { FieldSchemas } from "@packages/core/field-schema";
import {
  PageInputSchema,
  LimitInputSchema,
  SortDirectionSchema,
  CurrencyCodeSchema,
  AccountTypeSchema,
} from "@packages/core/zod-schemas";
import * as z from "zod";
import { IPBankAccountSchema } from "@/modules/bank-accounts/zod/bank-account.zod";
import { ISCommunitySchema } from "@/modules/communities/zod/community.zod";
import { ISCommunityMemberSchema } from "@/modules/community-members/zod/community-member.zod";

export const PoolCommunitySchema = ISCommunitySchema.pick({ id: true, name: true, logo: true, key: true });
export const MemberInPoolSchema = ISCommunityMemberSchema.pick({ id: true, user: true, role: true });
export const PoolPaymentIntervalSchema = z.enum(["monthly", "weekly"]);
export const PoolStatusSchema = z.enum(["initiated", "ongoing", "completed"]);
export const PoolPaymentModeSchema = z.enum(["direct_payment", "via_pool_account"]);
export const PoolMemberRoleSchema = z.enum(["owner", "admin", "member"]);

export const DeadLineUnitSchema = z.enum(["day", "week"]);

export const PaymentDeadlineSchema = z.object({
  value: z.number(),
  unit: DeadLineUnitSchema,
});

export const PoolAccountInfoSchema = z.object({
  accountType: AccountTypeSchema,
  bankAccount: IPBankAccountSchema,
});

export const PoolMemberSchema = z.object({
  member: MemberInPoolSchema,
  role: PoolMemberRoleSchema,
});

export const PoolSchema = z.object({
  id: z.string(),
  community: PoolCommunitySchema,
  name: z.string(),
  description: z.string(),
  amount: z.number(),
  currencyCode: CurrencyCodeSchema,
  paymentInterval: PoolPaymentIntervalSchema,
  noOfSlots: z.number(),
  paymentMode: PoolPaymentModeSchema,
  paymentDeadline: PaymentDeadlineSchema,
  poolAccountInfo: PoolAccountInfoSchema,
  poolMembers: z.array(PoolMemberSchema),
  status: PoolStatusSchema,
  trustScoringEnabled: z.boolean().optional(),
  startDate: z.number(),
  endDate: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const IPPoolSchema = PoolSchema.pick({ id: true, name: true, amount: true, status: true, community: true });
export const ISPoolSchema = PoolSchema.omit({ updatedAt: true });

export const PoolInputSchema = z
  .object({
    name: FieldSchemas.nameSchema("name"),
    description: FieldSchemas.textSchema("description"),
    amount: FieldSchemas.numberSchema("amount"),
    currencyCode: CurrencyCodeSchema,
    paymentInterval: FieldSchemas.enumSelectSchema("paymentInterval", PoolPaymentIntervalSchema),
    paymentMode: FieldSchemas.enumSelectSchema("paymentMode", PoolPaymentModeSchema),
    paymentDeadline: PaymentDeadlineSchema,
    poolAccountType: FieldSchemas.enumSelectSchema("poolAccountType", AccountTypeSchema).optional(),
    poolBankAccountId: FieldSchemas.dbIdSchema("poolBankAccountId").optional(),
    noOfSlot: FieldSchemas.numberSchema("noOfSlot"),
  })
  .refine(
    (data) => {
      if (data.paymentMode !== "via_pool_account") return true;
      return data.paymentMode === "via_pool_account" && data.poolAccountType;
    },
    {
      path: ["poolAccountType"],
      message: "Pool account Type is required",
    }
  )
  .refine(
    (data) => {
      if (data.paymentMode !== "via_pool_account") return true;
      return (
        data.paymentMode === "via_pool_account" && data.poolAccountType === AccountType.BankAccount && data.poolBankAccountId
      );
    },
    {
      path: ["poolBankAccountId"],
      message: "Pool Bank account is required",
    }
  )
  .refine(
    (data) => {
      const deadlineDays = data.paymentDeadline.value * (data.paymentDeadline.unit === "week" ? 7 : 1);
      const maxDeadlineDays = data.paymentInterval === "monthly" ? 15 : 3;
      return deadlineDays <= maxDeadlineDays;
    },
    {
      path: ["paymentDeadline"],
      message: "Payment deadline cannot exceed 15 days for monthly or 3 days for weekly payments",
    }
  );

export const PoolParamsSchema = z.object({
  id: FieldSchemas.dbIdSchema("poolId"),
});

export const PoolQueryResponse = z.object({
  data: z.array(IPPoolSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});

export const PoolSortKeySchema = z.enum(["name", "amount", "createdAt"]);
export const PoolQueryInputSchema = z.object({
  search: FieldSchemas.textSchema("search").optional(),
  page: PageInputSchema,
  limit: LimitInputSchema,
  communityId: FieldSchemas.dbIdSchema("communityId").optional(),
  paymentInterval: FieldSchemas.enumSelectSchema("paymentInterval", PoolPaymentIntervalSchema).optional(),
  paymentMode: FieldSchemas.enumSelectSchema("paymentMode", PoolPaymentModeSchema).optional(),
  memberId: FieldSchemas.dbIdSchema("memberId").optional(),
  memberIds: FieldSchemas.dbIdsSchema("memberIds").optional(),
  status: FieldSchemas.enumSelectSchema("status", PoolStatusSchema).optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", PoolSortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});

export const CommunityPoolQuerySchema = PoolQueryInputSchema.extend({
  communityId: FieldSchemas.dbIdSchema("communityId"),
  memberIsAdmin: z.boolean(),
});
