import type { z } from "zod";
import type {
  ISPoolSchema,
  IPPoolSchema,
  PoolSortKeySchema,
  PoolInputSchema,
  PoolQueryInputSchema,
  CommunityPoolQuerySchema,
  PoolStatusSchema,
  PoolPaymentIntervalSchema,
  PoolPaymentModeSchema,
  PoolMemberRoleSchema,
  DeadLineUnitSchema,
} from "../zod/pool.zod";

export type ISPool = z.infer<typeof ISPoolSchema>;
export type IPPool = z.infer<typeof IPPoolSchema>;

export type PoolSortKey = z.infer<typeof PoolSortKeySchema>;
export type PoolStatus = z.infer<typeof PoolStatusSchema>;
export type PoolPaymentInterval = z.infer<typeof PoolPaymentIntervalSchema>;
export type PoolPaymentMode = z.infer<typeof PoolPaymentModeSchema>;
export type PoolMemberRole = z.infer<typeof PoolMemberRoleSchema>;
export type DeadLineUnit = z.infer<typeof DeadLineUnitSchema>;

export type GetPoolQuery = z.infer<typeof PoolQueryInputSchema>;
export type GetCommunityPoolQuery = z.infer<typeof CommunityPoolQuerySchema>;
export type PoolInput = z.infer<typeof PoolInputSchema>;

export type ValidatePoolOptions = {
  status?: PoolStatus;
  notFound?: boolean;
};
