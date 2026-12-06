import { FieldSchemas } from "@packages/core/field-schema";
import {
  CurrencyCodeSchema,
  LimitInputSchema,
  PageInputSchema,
  SortDirectionSchema,
  AccountTypeSchema,
} from "@packages/core/zod-schemas";
import * as z from "zod";
import { IPBankAccountSchema } from "@/modules/bank-accounts/zod/bank-account.zod";
import { ISCommunityMemberSchema } from "@/modules/community-members/zod/community-member.zod";
import { ISPoolSlotSchema } from "@/modules/pools/zod/pool-slot.zod";

export const InvoiceStatusSchema = z.enum(["pending", "partially_paid", "paid", "cancelled"]);
export const InvoiceTypeSchema = z.enum(["pool"]);
export const InvoiceAccountInfoSchema = z.object({
  accountType: AccountTypeSchema,
  bankAccount: IPBankAccountSchema,
});

export const PoolSlotInInvoiceSchema = ISPoolSlotSchema;
export const SlotMemberSchema = ISCommunityMemberSchema.pick({ id: true, user: true, role: true });
const PoolInvoiceDataSchema = z.object({
  pool: z.string(),
  poolSlot: PoolSlotInInvoiceSchema,
  turnNumber: z.number().int().positive(),
  senderMember: SlotMemberSchema,
  receiverMember: SlotMemberSchema,
});

export const InvoiceSchema = z.object({
  id: z.string(),
  ref: z.string(),
  type: InvoiceTypeSchema,
  sender: InvoiceAccountInfoSchema,
  receiver: InvoiceAccountInfoSchema,
  currencyCode: CurrencyCodeSchema,
  amount: z.number(),
  transactions: z.array(z.string()).optional(),
  invoiceData: PoolInvoiceDataSchema,
  remittedAmount: z.number().nonnegative().optional(),
  status: InvoiceStatusSchema,
  dueDate: z.iso.datetime(),
  paidAt: z.iso.datetime().optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const IPInvoiceSchema = InvoiceSchema.omit({ updatedAt: true });
export const ISInvoiceSchema = InvoiceSchema.omit({ updatedAt: true });

export const PoolInvoiceInputSchema = z.object({
  type: z.literal("pool"),
  invoiceData: z.object({
    pool: FieldSchemas.dbIdSchema("pool"),
    poolSlot: FieldSchemas.dbIdSchema("poolSlot"),
    turnNumber: FieldSchemas.numberSchema("turnNumber").int().positive(),
  }),
  amount: FieldSchemas.numberSchema("amount"),
  currencyCode: CurrencyCodeSchema,
  status: InvoiceStatusSchema.optional(),
  transactions: z.array(FieldSchemas.dbIdSchema("transaction")).optional(),
  remittedAmount: FieldSchemas.numberSchema("remittedAmount").optional(),
  issuedAt: z.coerce.date(),
  dueDate: z.coerce.date(),
  paidAt: z.coerce.date().optional(),
});

export const InvoiceParamsSchema = z.object({
  id: FieldSchemas.dbIdSchema("invoiceId"),
});

export const PoolInvoiceCreateInputSchema = PoolInvoiceInputSchema.extend({
  invoiceData: PoolInvoiceInputSchema.shape.invoiceData.extend({
    senderMember: FieldSchemas.dbIdSchema("senderMember"),
    receiverMember: FieldSchemas.dbIdSchema("receiverMember"),
  }),
  sender: z.object({
    accountType: AccountTypeSchema,
    bankAccount: FieldSchemas.dbIdSchema("sender.bankAccount"),
  }),
  receiver: z.object({
    accountType: AccountTypeSchema,
    bankAccount: FieldSchemas.dbIdSchema("receiver.bankAccount"),
  }),
});

export const InvoiceSortKeySchema = z.enum(["createdAt", "dueDate", "issuedAt"]);
export const InvoicesQueryInputSchema = z.object({
  page: PageInputSchema,
  limit: LimitInputSchema,
  poolId: FieldSchemas.dbIdSchema("poolId").optional(),
  poolIds: FieldSchemas.dbIdsSchema("poolIds").optional(),
  poolSlotId: FieldSchemas.dbIdSchema("poolSlotId").optional(),
  memberId: FieldSchemas.dbIdSchema("memberId").optional(),
  memberIds: FieldSchemas.dbIdsSchema("memberIds").optional(),
  type: InvoiceTypeSchema.optional(),
  status: InvoiceStatusSchema.optional(),
  turnNumber: z.coerce.number().int().positive().optional(),
  sortKey: FieldSchemas.enumSelectSchema("sortKey", InvoiceSortKeySchema).optional(),
  sortDir: FieldSchemas.enumSelectSchema("sortDir", SortDirectionSchema).optional(),
});

export const InvoicesQueryResponse = z.object({
  data: z.array(IPInvoiceSchema),
  count: z.int(),
  page: z.int(),
  limit: z.int(),
});
