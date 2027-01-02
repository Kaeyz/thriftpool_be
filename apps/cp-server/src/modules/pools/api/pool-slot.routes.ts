import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import {
  PoolIdParamsSchema,
  PoolSlotIdParamsSchema,
  PoolSlotInputSchema,
  PoolSlotPaymentInputSchema,
  PoolSlotsQueryInputSchema,
} from "../zod/pool-slot.zod";
import { PoolSlotController } from "./pool-slot.controller";
import { allCommunityMembers, communityOwner } from "@/lib/definitions/roles";
import { useApiCtx } from "@/runtime/http/config/http-context";

export const webAppPoolSlotRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/pool-slots`;
  const communityMembers = useApiCtx({
    authenticate: true,
    requireCommunity: true,
    roleConfig: { community: allCommunityMembers },
  });
  const communityOwnerOnly = useApiCtx({
    authenticate: true,
    requireCommunity: true,
    roleConfig: { community: communityOwner },
  });
  const communityMembersWithTransaction = useApiCtx({
    authenticate: true,
    requireCommunity: true,
    roleConfig: { community: allCommunityMembers },
    dbTransaction: true,
  });
  const communityOwnerWithTransaction = useApiCtx({
    authenticate: true,
    requireCommunity: true,
    roleConfig: { community: communityOwner },
    dbTransaction: true,
  });

  router.post(
    `${rootPath}/pools/:poolId/slots`,
    communityOwnerOnly,
    validateHttpInput(PoolIdParamsSchema, "params"),
    validateHttpInput(PoolSlotInputSchema, "body"),
    catchHttpError(PoolSlotController.addNewSlot)
  );

  router.put(
    `${baseRoute}/:id/member`,
    communityOwnerOnly,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    validateHttpInput(PoolSlotInputSchema, "body"),
    catchHttpError(PoolSlotController.updatePoolSlotMember)
  );

  router.put(
    `${baseRoute}/:id/confirm`,
    communityOwnerWithTransaction,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    catchHttpError(PoolSlotController.confirmPoolSlot)
  );

  router.put(
    `${baseRoute}/:id/accept`,
    communityMembersWithTransaction,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    validateHttpInput(PoolSlotPaymentInputSchema, "body"),
    catchHttpError(PoolSlotController.userAcceptSlot)
  );

  router.put(
    `${baseRoute}/:id/bank-account`,
    communityMembersWithTransaction,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    validateHttpInput(PoolSlotPaymentInputSchema, "body"),
    catchHttpError(PoolSlotController.switchBankAccount)
  );

  router.put(
    `${baseRoute}/:id/reject`,
    communityMembersWithTransaction,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    catchHttpError(PoolSlotController.userRejectSlot)
  );

  router.put(
    `${baseRoute}/:id/revoke`,
    communityOwnerWithTransaction,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    catchHttpError(PoolSlotController.adminRevokeSlot)
  );

  router.get(
    `${baseRoute}/:id`,
    communityMembers,
    validateHttpInput(PoolSlotIdParamsSchema, "params"),
    catchHttpError(PoolSlotController.getPoolSlot)
  );

  router.get(
    baseRoute,
    communityMembers,
    validateHttpInput(PoolSlotsQueryInputSchema, "query"),
    catchHttpError(PoolSlotController.getPoolSlots)
  );

  return router;
};
