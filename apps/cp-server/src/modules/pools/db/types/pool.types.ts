import type { AccountType, CurrencyCode } from "@packages/core/enums";
import type { Document } from "mongoose";
import type { z } from "zod";
import type { DeadLineUnit, PoolMemberRole, PoolPaymentInterval, PoolPaymentMode, PoolStatus } from "../../common/pool.dto";
import type { PoolSchema } from "../../zod/pool.zod";

export type IPool = {
  community: string;
  name: string;
  description: string;
  amount: number;
  noOfSlots: number;
  currencyCode: CurrencyCode;
  paymentInterval: PoolPaymentInterval;
  paymentMode: PoolPaymentMode;
  poolAccountInfo: {
    accountType: AccountType;
    bankAccount: string;
  };
  poolMembers: {
    member: string;
    role: PoolMemberRole;
  }[];
  paymentDeadline: {
    value: number;
    unit: DeadLineUnit;
  };
  status: PoolStatus;
  trustScoringEnabled?: boolean;
  startDate: number;
  endDate: number;
};

export type IPoolInput = Partial<IPool>;

export type PoolDoc = z.infer<typeof PoolSchema> & Document;
