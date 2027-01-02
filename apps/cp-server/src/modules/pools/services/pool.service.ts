import type { CurrencyCode } from "@packages/core/enums";
import { AppError, StatusCodes } from "@packages/core/res-config";
import { transformIds } from "@packages/core/validation";
import type { GetCommunityPoolQuery, GetPoolQuery, PoolInput, ValidatePoolOptions } from "../common/pool.dto";
import * as resp from "../common/pool.res";
import { PoolSlotRepo } from "../db/repo/pool-slot.repo";
import { PoolRepo } from "../db/repo/pool.repo";
import type { IPoolInput } from "../db/types/pool.types";
import { PoolUtils } from "./pool.utils";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { assertPlanLimit } from "@/lib/helpers/subscription-limits";
import { BankAccountService } from "@/modules/bank-accounts";
import { CommunityMemberService } from "@/modules/community-members";
import { PoolInvoiceService } from "@/modules/invoices";
import type { PoolInvoiceCreateInput } from "@/modules/invoices/common/invoice.dto";
import { TrustScoreService } from "@/modules/trust-scores";

export class PoolService {
  private static async validatePoolBankAccount(ctx: Ctx, bankAccountId: string, ownerUserId: string, currencyCode: CurrencyCode) {
    const { data: bankAccount } = await BankAccountService.getBankAccount(ctx, bankAccountId);
    if (!bankAccount || bankAccount.user !== ownerUserId) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_bank_account_invalid);
    }
    if (bankAccount.accountDetail.currencyCode !== currencyCode) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_bank_account_currency_mismatch);
    }
  }

  static async getTrustScoringEnabled(ctx: Ctx, poolId: string) {
    const pool = await PoolRepo.getById(ctx, poolId);
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    return { data: pool.trustScoringEnabled === true, message: resp.pool_retrieved };
  }

  static async getCommunityPoolIds(ctx: Ctx): Promise<{ data: string[]; message: string }> {
    const communityId = ctx.community?.id || "";
    const data = await PoolRepo.getIdsByCommunity(ctx, communityId);
    return { data, message: resp.pool_retrieved };
  }

  static async createPool(ctx: Ctx, newPool: PoolInput) {
    const memberId = ctx?.communityMember?.id || "";
    const community = ctx.community;
    if (!community?.id) throw new AppError(StatusCodes.UNAUTHORIZED, "Community subscription is required");
    const communityId = community.id;

    if (!community.settings.supportedCurrencies.includes(newPool.currencyCode)) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_currency_not_supported);
    }

    const { count } = await PoolRepo.getAll(ctx, { communityId, status: "ongoing", page: 1, limit: 1 });
    assertPlanLimit(ctx, "noOfActivePools", count);

    const poolInput: IPoolInput = {
      community: communityId,
      amount: newPool.amount,
      currencyCode: newPool.currencyCode as CurrencyCode,
      description: newPool.description,
      name: newPool.name,
      noOfSlots: newPool.noOfSlot,
      paymentInterval: newPool.paymentInterval,
      paymentMode: newPool.paymentMode,
      poolMembers: [{ member: memberId, role: "owner" }],
      status: "initiated",
      paymentDeadline: newPool.paymentDeadline,
    };
    if (newPool.paymentMode === "via_pool_account") {
      if (!newPool.poolAccountType || !newPool.poolBankAccountId) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_account_bank_account_required);
      }
      const ownerUserId = ctx.loggedInUser?.id;
      if (!ownerUserId) throw new AppError(StatusCodes.UNAUTHORIZED, resp.pool_owner_only);
      await PoolService.validatePoolBankAccount(ctx, newPool.poolBankAccountId, ownerUserId, newPool.currencyCode);
      poolInput.poolAccountInfo = {
        accountType: newPool.poolAccountType,
        bankAccount: newPool.poolBankAccountId,
      };
    }

    const pool = await PoolRepo.create(ctx, poolInput);

    return { data: PoolUtils.sanitizePool(pool), message: resp.pool_created };
  }

  static async getPools(ctx: Ctx, query: GetCommunityPoolQuery) {
    const { memberIsAdmin, ...poolQuery } = query;
    if (!memberIsAdmin && !poolQuery.memberId) {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Community member ID is required");
    }
    const scopedQuery = memberIsAdmin ? poolQuery : { ...poolQuery, memberIds: undefined };
    const data = await PoolRepo.getAll(ctx, scopedQuery);
    return { data, message: resp.pool_retrieved };
  }

  static async getMyPools(ctx: Ctx, userId: string, query: GetPoolQuery) {
    const { data: memberIds } = await CommunityMemberService.getCommunityMemberIdsByUser(ctx, userId);
    const data = await PoolRepo.getAll(ctx, {
      ...query,
      memberId: undefined,
      memberIds: transformIds(memberIds),
    });
    return { data, message: resp.pool_retrieved };
  }

  static async getPool(ctx: Ctx, id: string, options?: ValidatePoolOptions) {
    let pool = await PoolRepo.getByIdInCommunity(ctx, id, ctx.community?.id || "");
    if (options) pool = PoolUtils.validatePool(pool, options);
    if (pool) {
      const memberId = ctx.communityMember?.id;
      const isPoolOwner = PoolUtils.isCurrentUserPoolOwner(ctx, pool);
      const isPoolMember = pool.poolMembers.some((poolMember) => poolMember.member.id === memberId);
      if (!isPoolOwner && !isPoolMember) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    }
    return { data: pool ? PoolUtils.sanitizePool(pool) : null, message: resp.pool_retrieved };
  }

  static async updatePool(ctx: Ctx, id: string, updateData: PoolInput) {
    let pool = await PoolRepo.getById(ctx, id);
    PoolUtils.validatePool(pool, { status: "initiated" });
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    if (updateData.currencyCode !== pool.currencyCode) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_currency_immutable);

    const poolInput: IPoolInput = {
      amount: updateData.amount,
      description: updateData.description,
      name: updateData.name,
      noOfSlots: updateData.noOfSlot,
      paymentInterval: updateData.paymentInterval,
      paymentMode: updateData.paymentMode,
      paymentDeadline: updateData.paymentDeadline,
    };

    if (updateData.paymentMode === "via_pool_account") {
      const poolOwner = pool.poolMembers.find((poolMember) => poolMember.role === "owner");
      if (!poolOwner?.member) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_owner_not_found);
      if (!updateData.poolAccountType || !updateData.poolBankAccountId) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_account_bank_account_required);
      }
      await PoolService.validatePoolBankAccount(
        ctx,
        updateData.poolBankAccountId,
        poolOwner.member.user.id,
        updateData.currencyCode
      );

      const { data: poolSlots } = await PoolSlotRepo.getAll(ctx, {
        poolId: id,
        page: 1,
        limit: pool.noOfSlots,
      });
      for (const poolSlot of poolSlots) {
        if (poolSlot.slotOwner.member.id === poolOwner.member.id && poolSlot.paymentInfo?.bankAccount) {
          PoolUtils.validatePoolOwnerSlotAccount(pool, poolOwner.member.id, poolSlot.paymentInfo.bankAccount.id, {
            paymentMode: updateData.paymentMode,
            poolBankAccountId: updateData.poolBankAccountId,
          });
        }
      }

      poolInput.poolAccountInfo = {
        accountType: updateData.poolAccountType,
        bankAccount: updateData.poolBankAccountId,
      };
    }

    pool = await PoolRepo.update(ctx, id, poolInput);

    if (!pool) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_not_updated);
    return { data: PoolUtils.sanitizePool(pool), message: resp.pool_updated };
  }

  static async startPool(ctx: Ctx, id: string) {
    const pool = PoolUtils.validatePoolOwnerAction(
      ctx,
      await PoolRepo.getByIdInCommunity(ctx, id, ctx.community?.id || ""),
      "initiated"
    );

    const { count } = await PoolRepo.getAll(ctx, {
      communityId: ctx.community?.id,
      status: "ongoing",
      page: 1,
      limit: 1,
    });
    assertPlanLimit(ctx, "noOfActivePools", count);

    const { data: poolSlots } = await PoolSlotRepo.getAll(
      ctx,
      { poolId: id, page: 1, limit: pool.noOfSlots, sortKey: "position", sortDir: "asc" },
      { paginate: false }
    );
    const plan = PoolUtils.createPoolStartPlan(pool, poolSlots);

    for (const { slot, plannedStartDate, plannedEndDate } of plan.scheduledSlots) {
      const slotUpdate = {
        plannedStartDate: plannedStartDate.getTime(),
        plannedEndDate: plannedEndDate.getTime(),
        ...(slot.id === plan.firstPoolSlot.id
          ? {
              startDate: plannedStartDate.getTime(),
              cycleState: {
                state: "active" as const,
                startDate: plannedStartDate.getTime(),
                endDate: plannedEndDate.getTime(),
              },
            }
          : {}),
      };
      const updatedSlot = await PoolSlotRepo.update(ctx, slot.id, slotUpdate);
      if (!updatedSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);
    }
    const invoices: PoolInvoiceCreateInput[] = [];
    const issuedAt = new Date();
    const receiver =
      pool.paymentMode === "direct_payment"
        ? PoolUtils.getSlotAccountInfo(plan.firstPoolSlot)
        : PoolUtils.requirePoolAccountInfo(plan);
    for (const { slot } of plan.scheduledSlots.slice(1)) {
      invoices.push(
        PoolUtils.createContributionInvoice(
          pool,
          slot,
          receiver,
          plan.firstPoolSlot.position,
          issuedAt,
          plan.firstSlotInvoiceDueDate
        )
      );
    }

    if (pool.paymentMode === "via_pool_account") {
      invoices.push(
        PoolUtils.createPoolAccountInvoice(
          pool,
          plan.firstPoolSlot,
          plan.scheduledSlots.length - 1,
          plan.firstPoolSlot.position,
          issuedAt,
          plan.firstPoolSlotPlannedEndDate
        )
      );
    }

    await PoolInvoiceService.createPoolStartInvoices(ctx, invoices);
    await TrustScoreService.recordPoolStart(ctx, {
      poolId: pool.id,
      amount: pool.amount,
      currencyCode: pool.currencyCode as CurrencyCode,
      totalTurns: pool.noOfSlots,
      slots: plan.scheduledSlots.map(({ slot }) => ({
        id: slot.id,
        memberId: slot.slotOwner.member.id,
        userId: slot.slotOwner.member.user.id,
        position: slot.position,
      })),
    });
    const updatedPool = await PoolRepo.update(ctx, id, {
      status: "ongoing",
      trustScoringEnabled: true,
      startDate: plan.startDate.getTime(),
      endDate: plan.endDate.getTime(),
    });
    if (!updatedPool) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_not_started);

    return { data: PoolUtils.sanitizePool(updatedPool), message: resp.pool_started };
  }

  static async startNextPool(ctx: Ctx, id: string) {
    const pool = PoolUtils.validatePoolOwnerAction(
      ctx,
      await PoolRepo.getByIdInCommunity(ctx, id, ctx.community?.id || ""),
      "ongoing"
    );

    const activeSlot = await PoolSlotRepo.getActiveByPool(ctx, id);
    if (!activeSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_found);

    const { data: invoices } = await PoolInvoiceService.getPoolInvoicesByTurn(ctx, id, activeSlot.position, pool.noOfSlots + 1);
    if (activeSlot.position < pool.noOfSlots && invoices.length === 0) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_turn_invoices_not_found);
    }
    const isFullyRemitted = invoices.every((invoice) => invoice.status === "paid");
    if (!isFullyRemitted) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_turn_invoices_unpaid);
    }

    const currentPosition = activeSlot.position;
    const isFinalSlot = currentPosition === pool.noOfSlots;
    let nextSlotId: string | undefined;
    let nextStartDate: number | undefined;
    let nextEndDate: number | undefined;
    if (!isFinalSlot) {
      const poolSlots = await PoolSlotRepo.getAll(
        ctx,
        { poolId: id, page: 1, limit: pool.noOfSlots, sortKey: "position", sortDir: "asc" },
        { paginate: false }
      );
      const nextSlot = poolSlots.data.find((slot) => slot.position === currentPosition + 1);
      if (!nextSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slots_incomplete);

      const plannedStartDate = nextSlot.plannedStartDate;
      const plannedEndDate = nextSlot.plannedEndDate;
      if (!plannedStartDate || !plannedEndDate) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slots_incomplete);
      }
      nextSlotId = nextSlot.id;
      nextStartDate = plannedStartDate;
      nextEndDate = plannedEndDate;

      const receiver = PoolUtils.getSlotAccountInfo(nextSlot);
      const contributingSlots = poolSlots.data.filter((slot) => slot.id !== nextSlot.id);
      const poolAccountInfo = PoolUtils.getPoolAccountInfo(pool);

      const paymentReceiver = pool.paymentMode === "direct_payment" ? receiver : poolAccountInfo;
      if (!paymentReceiver) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_account_required);
      const issuedAt = new Date();
      const dueDate = PoolUtils.getInvoiceDueDate(new Date(plannedEndDate), pool.paymentDeadline);
      const invoicesToCreate: PoolInvoiceCreateInput[] = contributingSlots.map((slot) =>
        PoolUtils.createContributionInvoice(pool, slot, paymentReceiver, nextSlot.position, issuedAt, dueDate)
      );

      if (poolAccountInfo && contributingSlots.length > 0) {
        invoicesToCreate.push(
          PoolUtils.createPoolAccountInvoice(
            pool,
            nextSlot,
            contributingSlots.length,
            nextSlot.position,
            issuedAt,
            new Date(plannedEndDate)
          )
        );
      }

      const { data: savedInvoiceIds } = await PoolInvoiceService.createPoolStartInvoices(ctx, invoicesToCreate);
      if (savedInvoiceIds.length !== invoicesToCreate.length) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_next_turn_invoices_not_created);
      }
    }

    const now = Date.now();
    const completedSlot = await PoolSlotRepo.completeActiveCycle(ctx, id, activeSlot.id, now);
    if (!completedSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_cycle_not_advanced);

    if (nextSlotId !== undefined && nextStartDate !== undefined && nextEndDate !== undefined) {
      const activatedSlot = await PoolSlotRepo.activateCycle(ctx, id, nextSlotId, nextStartDate, nextEndDate);
      if (!activatedSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_cycle_not_advanced);
    }

    const updatedPool = await PoolRepo.update(ctx, id, { status: isFinalSlot ? "completed" : "ongoing" });
    if (!updatedPool) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_not_updated);
    return {
      data: PoolUtils.sanitizePool(updatedPool),
      message: isFinalSlot ? resp.pool_completed : resp.pool_next_turn_started,
    };
  }

  static async deletePool(ctx: Ctx, id: string) {
    const communityId = ctx?.community?.id || "";
    const pool = await PoolRepo.getByIdInCommunity(ctx, id, communityId);
    PoolUtils.validatePool(pool, { status: "initiated" });

    const deleted = await PoolRepo.delete(ctx, id, communityId);
    if (!deleted) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_not_deleted);
    return { data: null, message: resp.pool_deleted };
  }
}
