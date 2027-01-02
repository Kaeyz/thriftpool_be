import type { AccountType } from "@packages/core/enums";
import { AppError, StatusCodes } from "@packages/core/res-config";
import type { GetPoolSlotQuery, PoolSlotInput, PoolSlotPaymentInput, ValidatePoolSlotOptions } from "../common/pool-slot.dto";
import * as resp from "../common/pool.res";
import { PoolSlotRepo } from "../db/repo/pool-slot.repo";
import { PoolRepo } from "../db/repo/pool.repo";
import { PoolUtils } from "./pool.utils";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { assertPlanLimit } from "@/lib/helpers/subscription-limits";
import { BankAccountService } from "@/modules/bank-accounts";
import { CommunityMemberService } from "@/modules/community-members";
import { PoolInvoiceService } from "@/modules/invoices";
import { NotificationService } from "@/modules/notifications";
import type { PoolDoc } from "@/modules/pools/db/types/pool.types";
import { TransactionService } from "@/modules/transactions";

export class PoolSlotService {
  private static validateSlotAccountCurrency(pool: PoolDoc, accountCurrencyCode: string) {
    if (accountCurrencyCode !== pool.currencyCode) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.slot_bank_account_currency_mismatch);
    }
  }

  static async getPoolRecord(ctx: Ctx, id: string) {
    const data = await PoolRepo.getById(ctx, id);
    return { data, message: resp.pool_retrieved };
  }

  static async getPoolSlotRecord(ctx: Ctx, id: string) {
    const data = await PoolSlotRepo.getById(ctx, id);
    return { data, message: resp.pool_slot_retrieved };
  }

  private static async notifyPoolOwners(
    ctx: Ctx,
    pool: PoolDoc | null,
    poolSlotId: string,
    slotOwnerName: string,
    status: "approved" | "rejected"
  ) {
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);

    const poolOwner = pool.poolMembers.find((poolMember) => poolMember.role === "owner");
    if (!poolOwner) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_owner_not_found);

    await NotificationService.createNotification(ctx, {
      userId: poolOwner.member.user.id,
      namespace: "web-app",
      type: `pool_slot_${status === "approved" ? "accepted" : "rejected"}`,
      title: "Pool slot update",
      message: `${slotOwnerName || "A member"} ${status === "approved" ? "accepted" : "rejected"} their slot in ${pool.name}.`,
      data: { poolId: pool.id, poolSlotId, status },
    });
  }

  private static async addPoolMemberIfMissing(ctx: Ctx, poolId: string, memberId: string) {
    await PoolRepo.addMemberIfMissing(ctx, poolId, memberId);
  }

  private static async removePoolMemberIfUnused(ctx: Ctx, poolId: string, memberId: string, excludedSlotId: string) {
    const otherSlot = await PoolSlotRepo.getOtherSlotForMember(ctx, poolId, memberId, excludedSlotId);
    if (!otherSlot) await PoolRepo.removeMember(ctx, poolId, memberId);
  }

  static async addNewSlot(ctx: Ctx, poolId: string, newSlot: PoolSlotInput) {
    const communityId = ctx.community?.id;
    if (!communityId) throw new AppError(StatusCodes.UNAUTHORIZED, "Community subscription is required");
    const pool = await PoolRepo.getByIdInCommunity(ctx, poolId, communityId);
    PoolUtils.validatePool(pool, { notFound: true, status: "initiated" });
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    if (!PoolUtils.isCurrentUserPoolOwner(ctx, pool)) {
      throw new AppError(StatusCodes.UNAUTHORIZED, resp.pool_owner_only);
    }
    if (newSlot.position > pool.noOfSlots) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_position_exceeds_capacity);
    }

    const poolSlotExist = await PoolSlotRepo.getByPosition(ctx, poolId, newSlot.position);
    if (poolSlotExist) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_position_exist);

    const poolIds = await PoolRepo.getIdsByCommunity(ctx, communityId);
    const { count } = await PoolSlotRepo.getAll(ctx, { poolIds, page: 1, limit: 1 });
    assertPlanLimit(ctx, "noOfPoolSlots", count);

    const { data: slotMember } = await CommunityMemberService.getCommunityMemberById(ctx, newSlot.memberId, {
      isActive: true,
    });
    const isSlotOwner = PoolUtils.isPoolOwner(pool, newSlot.memberId);
    let paymentInfo: { accountType: AccountType; bankAccount: string } | undefined;

    if (isSlotOwner) {
      if (!newSlot.accountType || !newSlot.bankAccountId) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_account_required);
      }

      const { data: bankAccount } = await BankAccountService.getBankAccount(ctx, newSlot.bankAccountId);
      if (!bankAccount || bankAccount.user !== slotMember?.user.id) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.slot_bank_account_invalid);
      }
      PoolSlotService.validateSlotAccountCurrency(pool, bankAccount.accountDetail.currencyCode);
      PoolUtils.validatePoolOwnerSlotAccount(pool, newSlot.memberId, newSlot.bankAccountId);

      paymentInfo = { accountType: newSlot.accountType, bankAccount: newSlot.bankAccountId };
    }

    const slot = await PoolSlotRepo.create(ctx, {
      slotOwner: { member: newSlot.memberId, status: isSlotOwner ? "approved" : "draft" },
      position: newSlot.position,
      pool: poolId,
      ...(paymentInfo ? { paymentInfo } : {}),
    });
    await PoolSlotService.addPoolMemberIfMissing(ctx, poolId, newSlot.memberId);

    return { data: PoolUtils.sanitizePoolSlot(slot), message: resp.pool_created };
  }

  static async getPoolSlots(ctx: Ctx, query: GetPoolSlotQuery) {
    const result = await PoolSlotRepo.getAll(ctx, query);
    return { data: result, message: resp.pool_slots_retrieved };
  }

  static async getPoolSlot(ctx: Ctx, id: string, options?: ValidatePoolSlotOptions) {
    const poolSlot = await PoolSlotRepo.getById(ctx, id);
    if (options?.notFound && !poolSlot) {
      throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    }

    return { data: poolSlot ? PoolUtils.sanitizePoolSlot(poolSlot) : null, message: resp.pool_slot_retrieved };
  }

  static async updatePoolSlotMember(ctx: Ctx, poolSlotId: string, slotData: PoolSlotInput) {
    let poolSlot = await PoolSlotRepo.getById(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    const previousMemberId = poolSlot.slotOwner?.member?.id;

    const poolId = PoolUtils.validatePoolIdFromSlot(poolSlot);
    const pool = await PoolRepo.getById(ctx, poolId);
    PoolUtils.validatePool(pool, { notFound: true, status: "initiated" });
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    if (!PoolUtils.isCurrentUserPoolOwner(ctx, pool)) {
      throw new AppError(StatusCodes.UNAUTHORIZED, resp.pool_owner_only);
    }

    const { data: slotMember } = await CommunityMemberService.getCommunityMemberById(ctx, slotData.memberId, {
      isActive: true,
    });
    const isSlotOwner = PoolUtils.isPoolOwner(pool, slotData.memberId);
    let paymentInfo: { accountType: AccountType; bankAccount: string } | undefined;

    if (isSlotOwner) {
      if (!slotData.accountType || !slotData.bankAccountId) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_account_required);
      }

      const { data: bankAccount } = await BankAccountService.getBankAccount(ctx, slotData.bankAccountId);
      if (!bankAccount || bankAccount.user !== slotMember?.user.id) {
        throw new AppError(StatusCodes.BAD_REQUEST, resp.slot_bank_account_invalid);
      }
      PoolSlotService.validateSlotAccountCurrency(pool, bankAccount.accountDetail.currencyCode);
      PoolUtils.validatePoolOwnerSlotAccount(pool, slotData.memberId, slotData.bankAccountId);

      paymentInfo = { accountType: slotData.accountType, bankAccount: slotData.bankAccountId };
    }

    poolSlot = await PoolSlotRepo.update(
      ctx,
      poolSlotId,
      {
        slotOwner: { member: slotData.memberId, status: isSlotOwner ? "approved" : "draft" },
        ...(paymentInfo ? { paymentInfo } : {}),
      },
      !paymentInfo
    );
    if (!poolSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);

    await PoolSlotService.addPoolMemberIfMissing(ctx, poolId, slotData.memberId);
    if (previousMemberId && previousMemberId !== slotData.memberId) {
      await PoolSlotService.removePoolMemberIfUnused(ctx, poolId, previousMemberId, poolSlotId);
    }

    return { data: PoolUtils.sanitizePoolSlot(poolSlot), message: resp.pool_slot_updated };
  }

  static async switchBankAccount(ctx: Ctx, poolSlotId: string, paymentInfo: PoolSlotPaymentInput) {
    const poolSlot = await PoolSlotRepo.getById(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    if (poolSlot.slotOwner?.member?.id !== ctx.communityMember?.id) {
      throw new AppError(StatusCodes.UNAUTHORIZED, resp.pool_slot_not_owned);
    }

    const poolId = PoolUtils.validatePoolIdFromSlot(poolSlot);
    const pool = await PoolRepo.getById(ctx, poolId);
    PoolUtils.validatePool(pool, { notFound: true, status: "ongoing" });
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    const poolOwner = pool.poolMembers.find((poolMember) => poolMember.role === "owner");
    if (!poolOwner?.member) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_owner_not_found);
    const poolAccountReceiver =
      pool.paymentMode === "via_pool_account" && poolOwner.member.id === poolSlot.slotOwner.member.id
        ? PoolUtils.getPoolAccountInfo(pool)
        : undefined;

    const { data: bankAccount } = await BankAccountService.getBankAccount(ctx, paymentInfo.bankAccountId);
    if (!bankAccount || bankAccount.user !== poolSlot.slotOwner.member.user.id) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.slot_bank_account_invalid);
    }
    PoolSlotService.validateSlotAccountCurrency(pool, bankAccount.accountDetail.currencyCode);
    PoolUtils.validatePoolOwnerSlotAccount(pool, poolSlot.slotOwner.member.id, paymentInfo.bankAccountId);

    const { data: invoices } = await PoolInvoiceService.getInvoicesForSlot(
      ctx,
      poolId,
      poolSlotId,
      poolSlot.slotOwner.member.id,
      poolSlot.position
    );
    const { data: hasUnsettledTransactions } = await TransactionService.hasUnsettledTransactionsForInvoices(
      ctx,
      invoices.map((invoice) => invoice.id)
    );
    if (hasUnsettledTransactions) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_pending_transactions);
    }

    const updatedSlot = await PoolSlotRepo.update(ctx, poolSlotId, {
      paymentInfo: {
        accountType: paymentInfo.accountType,
        bankAccount: paymentInfo.bankAccountId,
      },
    });
    if (!updatedSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);

    await PoolInvoiceService.updateOutstandingInvoicesForSlot(
      ctx,
      poolId,
      poolSlotId,
      poolSlot.slotOwner.member.id,
      poolSlot.position,
      paymentInfo.accountType,
      paymentInfo.bankAccountId,
      poolAccountReceiver
        ? { accountType: poolAccountReceiver.accountType, bankAccountId: poolAccountReceiver.bankAccount }
        : undefined
    );

    if (poolOwner.member.user.id !== poolSlot.slotOwner.member.user.id) {
      await NotificationService.createNotification(ctx, {
        userId: poolOwner.member.user.id,
        namespace: "web-app",
        type: "pool_slot_bank_account_updated",
        title: "Pool member changed bank account",
        message: `A member changed the bank account for their slot in ${pool.name}.`,
        data: { poolId, poolSlotId },
      });
    }

    return { data: PoolUtils.sanitizePoolSlot(updatedSlot), message: resp.pool_slot_bank_account_updated };
  }

  static async confirmPoolSlot(ctx: Ctx, poolSlotId: string) {
    let poolSlot = await PoolSlotRepo.getById(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    if (!poolSlot?.slotOwner?.member) throw new AppError(StatusCodes.BAD_REQUEST, resp.no_slot_owner);

    const poolId = PoolUtils.validatePoolIdFromSlot(poolSlot);
    const pool = await PoolRepo.getById(ctx, poolId);
    PoolUtils.validatePool(pool, { notFound: true, status: "initiated" });

    poolSlot = await PoolSlotRepo.update(ctx, poolSlotId, {
      slotOwner: { member: poolSlot.slotOwner.member.id, status: "pending" },
    });
    if (!poolSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);

    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    await NotificationService.createNotification(ctx, {
      userId: poolSlot.slotOwner.member.user.id,
      namespace: "web-app",
      type: "pool_slot_confirmation_requested",
      title: "Pool slot confirmation",
      message: `Please confirm your slot in ${pool.name}.`,
      data: { poolId, poolSlotId, status: "pending" },
    });

    return { data: PoolUtils.sanitizePoolSlot(poolSlot), message: resp.pool_slot_updated };
  }

  static async userAcceptSlot(ctx: Ctx, poolSlotId: string, paymentInfo: PoolSlotPaymentInput) {
    let poolSlot = await PoolSlotRepo.getById(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    if (!poolSlot.slotOwner?.member) throw new AppError(StatusCodes.BAD_REQUEST, resp.no_slot_owner);
    if (poolSlot.slotOwner.member.id !== ctx.communityMember?.id) {
      throw new AppError(StatusCodes.UNAUTHORIZED, resp.pool_slot_not_owned);
    }
    if (poolSlot.slotOwner.status !== "pending") {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pool slot is not pending approval");
    }

    const { data: bankAccount } = await BankAccountService.getBankAccount(ctx, paymentInfo.bankAccountId);
    if (!bankAccount || bankAccount.user !== poolSlot.slotOwner.member.user.id) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.slot_bank_account_invalid);
    }

    const poolId = PoolUtils.validatePoolIdFromSlot(poolSlot);
    const pool = await PoolRepo.getById(ctx, poolId);
    PoolUtils.validatePool(pool, { notFound: true, status: "initiated" });
    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    PoolSlotService.validateSlotAccountCurrency(pool, bankAccount.accountDetail.currencyCode);
    PoolUtils.validatePoolOwnerSlotAccount(pool, poolSlot.slotOwner.member.id, paymentInfo.bankAccountId);

    poolSlot = await PoolSlotRepo.update(ctx, poolSlotId, {
      slotOwner: { member: poolSlot.slotOwner.member.id, status: "approved" },
      paymentInfo: {
        accountType: paymentInfo.accountType,
        bankAccount: paymentInfo.bankAccountId,
      },
    });
    if (!poolSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);

    await PoolSlotService.addPoolMemberIfMissing(ctx, poolId, poolSlot.slotOwner.member.id);

    await PoolSlotService.notifyPoolOwners(
      ctx,
      pool,
      poolSlotId,
      [poolSlot.slotOwner.member.user.firstName, poolSlot.slotOwner.member.user.lastName].filter(Boolean).join(" "),
      "approved"
    );

    return { data: PoolUtils.sanitizePoolSlot(poolSlot), message: resp.pool_slot_accepted };
  }

  static async userRejectSlot(ctx: Ctx, poolSlotId: string) {
    let poolSlot = await PoolSlotRepo.getById(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    if (!poolSlot.slotOwner?.member) throw new AppError(StatusCodes.BAD_REQUEST, resp.no_slot_owner);
    if (poolSlot.slotOwner.member.id !== ctx.communityMember?.id) {
      throw new AppError(StatusCodes.UNAUTHORIZED, resp.pool_slot_not_owned);
    }
    if (poolSlot.slotOwner.status !== "pending") {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pool slot is not pending approval");
    }

    const poolId = PoolUtils.validatePoolIdFromSlot(poolSlot);
    const pool = await PoolRepo.getById(ctx, poolId);
    PoolUtils.validatePool(pool, { notFound: true, status: "initiated" });

    poolSlot = await PoolSlotRepo.update(ctx, poolSlotId, {
      slotOwner: { member: poolSlot.slotOwner.member.id, status: "rejected" },
    });
    if (!poolSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);

    await PoolSlotService.removePoolMemberIfUnused(ctx, poolId, poolSlot.slotOwner.member.id, poolSlotId);

    const slotOwnerName = [poolSlot.slotOwner.member.user.firstName, poolSlot.slotOwner.member.user.lastName]
      .filter(Boolean)
      .join(" ");
    await PoolSlotService.notifyPoolOwners(ctx, pool, poolSlotId, slotOwnerName, "rejected");

    return { data: PoolUtils.sanitizePoolSlot(poolSlot), message: resp.pool_slot_rejected };
  }

  static async adminRevokeSlot(ctx: Ctx, poolSlotId: string) {
    let poolSlot = await PoolSlotRepo.getById(ctx, poolSlotId);
    if (!poolSlot) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_slot_not_found);
    if (!poolSlot.slotOwner?.member) throw new AppError(StatusCodes.BAD_REQUEST, resp.no_slot_owner);

    const poolId = PoolUtils.validatePoolIdFromSlot(poolSlot);
    const pool = await PoolRepo.getById(ctx, poolId);
    PoolUtils.validatePool(pool, { notFound: true, status: "initiated" });

    poolSlot = await PoolSlotRepo.update(ctx, poolSlotId, {
      slotOwner: { member: poolSlot.slotOwner.member.id, status: "rejected" },
    });
    if (!poolSlot) throw new AppError(StatusCodes.BAD_REQUEST, resp.pool_slot_not_updated);

    await PoolSlotService.removePoolMemberIfUnused(ctx, poolId, poolSlot.slotOwner.member.id, poolSlotId);

    if (!pool) throw new AppError(StatusCodes.NOT_FOUND, resp.pool_not_found);
    await NotificationService.createNotification(ctx, {
      userId: poolSlot.slotOwner.member.user.id,
      namespace: "web-app",
      type: "pool_slot_revoked",
      title: "Pool slot revoked",
      message: `Your slot in ${pool.name} has been revoked.`,
      data: { poolId, poolSlotId, status: "revoked" },
    });

    return { data: PoolUtils.sanitizePoolSlot(poolSlot), message: resp.pool_slot_revoked };
  }
}
