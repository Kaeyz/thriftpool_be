import { AccountType, type CurrencyCode } from "@packages/core/enums";
import { generateUniqueRef } from "@packages/core/helpers";
import { Types, type Connection } from "mongoose";
import * as z from "zod";
import { BankAccountUtils } from "../modules/bank-accounts/services/bank-account.utils";
import { AccountDetailSchema } from "../modules/bank-accounts/zod/account-details.zod";
import { calculatePoolPoints, ScoreDecimal } from "../modules/trust-scores/common/score.utils";
import {
  amount,
  currencies,
  currencySchema,
  database,
  inTransaction,
  mappingId,
  mediaFile,
  migrateMediaAsset,
  objectId,
  parseId,
  requiredEnv,
  timestamps,
} from "./migration-common";

const memberSchema = z.object({
  _id: objectId,
  user: objectId,
  position: z.number().int().positive(),
  membershipStatus: z.enum(["invited", "accepted", "rejected"]),
  accountDetails: z.unknown().optional(),
});
const poolSchema = z.object({
  _id: objectId,
  name: z.string().min(1),
  description: z.string().default(""),
  amount: z.string(),
  currency: currencySchema,
  maxNoOfUsers: z.number().int().positive(),
  adminId: z.string(),
  paymentInterval: z.enum(["monthly", "weekly"]),
  members: z.array(memberSchema),
  poolState: z.enum(["initiated", "ongoing", "completed"]),
  poolStartDate: z.date().optional(),
  ...timestamps,
});
const contributionSchema = z.object({
  _id: objectId,
  pool: objectId,
  user: objectId,
  amount: z.string(),
  currency: currencySchema,
  memberInvitationId: z.string(),
  contributionNumber: z.number().int().positive(),
  status: z.enum(["scheduled", "ongoing", "completed"]),
  ...timestamps,
});
const paymentSchema = z.object({
  _id: objectId,
  pool: objectId,
  contribution: objectId,
  payer: objectId,
  receiver: objectId,
  amount: z.string(),
  currency: currencySchema,
  status: z.enum(["uploaded", "approved"]),
  photo: z.object({ publicId: z.string().optional(), url: z.string().optional() }).optional(),
  ...timestamps,
});

type LegacyPool = z.infer<typeof poolSchema>;
type LegacyContribution = z.infer<typeof contributionSchema>;
type LegacyPayment = z.infer<typeof paymentSchema>;
type Slot = {
  id: Types.ObjectId;
  legacyUser: string;
  memberId: Types.ObjectId;
  userId: Types.ObjectId;
  position: number;
  bankAccount?: Types.ObjectId;
};

function scheduledDate(start: Date, interval: LegacyPool["paymentInterval"], period: number): Date {
  const date = new Date(start);
  if (interval === "weekly") {
    date.setUTCDate(date.getUTCDate() + 7 * period);
  } else {
    const monthIndex = start.getUTCMonth() + period;
    const year = start.getUTCFullYear() + Math.floor(monthIndex / 12);
    const month = monthIndex % 12;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    date.setUTCDate(1);
    date.setUTCFullYear(year, month, Math.min(start.getUTCDate(), lastDay));
  }
  return date;
}

function checkHistory(pool: LegacyPool, contributions: LegacyContribution[], payments: LegacyPayment[]) {
  const positions = new Set<number>();
  const membersByInvitation = new Map(pool.members.map((member) => [member._id.toHexString(), member]));
  const users = new Set(pool.members.map((member) => member.user.toHexString()));
  if (users.size !== pool.members.length && contributions.length) {
    throw new Error("Cannot identify payment slots when one user owns multiple slots");
  }
  for (const contribution of contributions) {
    const member = membersByInvitation.get(contribution.memberInvitationId);
    if (!member || !member.user.equals(contribution.user) || member.position !== contribution.contributionNumber) {
      throw new Error(`Contribution ${contribution._id} does not match its member and position`);
    }
    if (positions.has(member.position)) throw new Error(`Multiple contributions for position ${member.position}`);
    positions.add(member.position);
    if (contribution.currency !== pool.currency) throw new Error(`Contribution ${contribution._id} has a different currency`);
    if (
      Math.round(amount(contribution.amount, `Contribution ${contribution._id} amount`) * 100) !==
      Math.round(amount(pool.amount, "Pool amount") * 100)
    ) {
      throw new Error(`Contribution ${contribution._id} amount differs from the pool amount`);
    }
  }
  const byId = new Map(contributions.map((contribution) => [contribution._id.toHexString(), contribution]));
  for (const payment of payments) {
    const contribution = byId.get(payment.contribution.toHexString());
    if (
      !contribution ||
      !payment.pool.equals(pool._id) ||
      !payment.receiver.equals(contribution.user) ||
      !users.has(payment.payer.toHexString()) ||
      payment.payer.equals(payment.receiver) ||
      payment.currency !== pool.currency
    ) {
      throw new Error(`Payment ${payment._id} has invalid contribution, parties, or currency`);
    }
    if (amount(payment.amount, `Payment ${payment._id} amount`) <= 0) throw new Error(`Payment ${payment._id} must be positive`);
    if (contribution.status === "scheduled") throw new Error(`Scheduled contribution ${contribution._id} has a payment`);
    if (payment.status === "uploaded" && !mediaFile(payment.photo)) throw new Error(`Payment ${payment._id} has no proof`);
  }
  if (pool.poolState === "initiated") {
    if (contributions.length || payments.length) throw new Error("An initiated pool cannot have contribution history");
  } else {
    if (!pool.poolStartDate || pool.members.length !== pool.maxNoOfUsers || contributions.length !== pool.maxNoOfUsers) {
      throw new Error("A started pool needs a start date and a contribution for every slot");
    }
    const ordered = [...contributions].sort((a, b) => a.contributionNumber - b.contributionNumber);
    const states = ordered.map((item) => item.status).join(",");
    const expected = pool.poolState === "completed" ? /^completed(?:,completed)*$/ : /^(?:completed,)*ongoing(?:,scheduled)*$/;
    if (!expected.test(states)) throw new Error("Contribution statuses do not form a valid pool cycle");
    if (pool.members.some((member) => member.membershipStatus !== "accepted")) {
      throw new Error("All slots in a started pool must be accepted");
    }
  }
}

export async function migratePool(oldConnection: Connection, newConnection: Connection, source: string) {
  const poolId = parseId(requiredEnv("POOL_ID"), "POOL_ID");
  const communityId = parseId(requiredEnv("COMMUNITY_ID"), "COMMUNITY_ID");
  const paymentMode = z.enum(["direct_payment", "via_pool_account"]).parse(requiredEnv("PAYMENT_MODE"));
  const deadlineValue = Number(requiredEnv("PAYMENT_DEADLINE_VALUE"));
  const deadlineUnit = z.enum(["day", "week"]).parse(requiredEnv("PAYMENT_DEADLINE_UNIT"));
  if (!Number.isInteger(deadlineValue) || deadlineValue < 0)
    throw new Error("PAYMENT_DEADLINE_VALUE must be a non-negative integer");
  const db = database(newConnection);
  const oldDb = database(oldConnection);
  const rawPool = await oldDb.collection("pools").findOne({ _id: poolId });
  if (!rawPool) throw new Error("Legacy pool not found");
  const pool = poolSchema.parse(rawPool);
  const contributions = (await oldDb.collection("contributions").find({ pool: poolId }).toArray()).map((item) =>
    contributionSchema.parse({ ...item, amount: item.amount === undefined ? pool.amount : item.amount })
  );
  const payments = (
    await oldDb
      .collection("payments")
      .find({ $or: [{ pool: poolId }, { contribution: { $in: contributions.map((item) => item._id) } }] })
      .toArray()
  ).map((item) => paymentSchema.parse(item));
  const poolAmount = amount(pool.amount, "Pool amount");
  if (poolAmount <= 0) throw new Error("Pool amount must be positive");
  if (deadlineValue * (deadlineUnit === "week" ? 7 : 1) > (pool.paymentInterval === "monthly" ? 15 : 3)) {
    throw new Error("Payment deadline exceeds the interval limit");
  }
  if (
    pool.members.some((member) => member.position > pool.maxNoOfUsers) ||
    new Set(pool.members.map((member) => member.position)).size !== pool.members.length
  ) {
    throw new Error("Pool member positions are invalid or duplicated");
  }
  if (pool.poolState !== "initiated" && paymentMode !== "direct_payment") {
    throw new Error("Started legacy pools can only be imported as direct_payment: pool-account transfers cannot be inferred");
  }
  checkHistory(pool, contributions, payments);
  const ownerId = parseId(pool.adminId, "Legacy pool adminId");
  const poolBankAccountId =
    paymentMode === "via_pool_account" ? parseId(requiredEnv("POOL_BANK_ACCOUNT_ID"), "POOL_BANK_ACCOUNT_ID") : undefined;

  return inTransaction(newConnection, async (session) => {
    const mappings = db.collection<{ _id: string; targetId: Types.ObjectId }>("legacy_migration_mappings");
    const poolMappingId = mappingId(source, "pool", poolId);
    const prior = await mappings.findOne({ _id: poolMappingId }, { session });
    if (prior) {
      const existing = await db.collection("pools").findOne({ _id: prior.targetId }, { session });
      if (!existing || !existing.community.equals(communityId))
        throw new Error("Pool was already migrated to a different or missing destination");
      return { poolId: prior.targetId.toHexString(), alreadyMigrated: true };
    }
    if (!(await db.collection("communities").findOne({ _id: communityId }, { session }))) {
      throw new Error("Destination community not found");
    }

    const memberIds = new Map<string, Types.ObjectId>();
    const mappedUsers = new Map<string, Types.ObjectId>();
    const destinationUsers = new Set<string>();
    const userIds = new Set([ownerId.toHexString(), ...pool.members.map((member) => member.user.toHexString())]);
    for (const legacyId of userIds) {
      const mapping = await mappings.findOne({ _id: mappingId(source, "user", new Types.ObjectId(legacyId)) }, { session });
      if (!mapping) throw new Error(`User ${legacyId} is not migrated; run the users script first`);
      if (destinationUsers.has(mapping.targetId.toHexString())) {
        throw new Error("Multiple legacy users map to the same destination user in this pool");
      }
      destinationUsers.add(mapping.targetId.toHexString());
      mappedUsers.set(legacyId, mapping.targetId);
      const user = await db.collection("users").findOne({ _id: mapping.targetId }, { session });
      if (!user) throw new Error(`Mapped user ${legacyId} does not exist`);
      const matches = await db
        .collection("community_members")
        .find({ community: communityId, user: mapping.targetId }, { session })
        .limit(2)
        .toArray();
      if (matches.length > 1) throw new Error(`Multiple community memberships for user ${legacyId}`);
      let memberId = matches[0]?._id;
      if (!memberId) {
        memberId = (
          await db.collection("community_members").insertOne(
            {
              community: communityId,
              user: mapping.targetId,
              emailAddress: user.email?.address,
              role: "member",
              status: user.isSuspended ? "suspended" : "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            { session }
          )
        ).insertedId;
      }
      memberIds.set(legacyId, memberId);
    }
    const ownerMemberId = memberIds.get(ownerId.toHexString());
    if (!ownerMemberId) throw new Error("Pool owner could not be resolved");
    const ownerMapping = await mappings.findOne({ _id: mappingId(source, "user", ownerId) }, { session });
    if (!ownerMapping) throw new Error("Pool owner is not migrated");
    if (poolBankAccountId) {
      const account = await db
        .collection("bank_accounts")
        .findOne({ _id: poolBankAccountId, user: ownerMapping.targetId }, { session });
      if (!account || account.accountDetail?.currencyCode !== currencies[pool.currency]) {
        throw new Error("Pool bank account must belong to the pool owner and match the pool currency");
      }
    }

    const newPoolId = new Types.ObjectId();
    const slots: Slot[] = [];
    for (const member of pool.members) {
      const legacyUser = member.user.toHexString();
      const memberId = memberIds.get(legacyUser);
      if (!memberId) throw new Error(`Missing community member for user ${legacyUser}`);
      const userId = mappedUsers.get(legacyUser);
      if (!userId) throw new Error("Slot user could not be resolved");
      let bankAccount: Types.ObjectId | undefined;
      if (member.accountDetails != null && (typeof member.accountDetails !== "object" || Array.isArray(member.accountDetails))) {
        throw new Error(`Invalid bank account details for legacy user ${legacyUser}`);
      }
      if (
        member.accountDetails &&
        typeof member.accountDetails === "object" &&
        !Array.isArray(member.accountDetails) &&
        Object.keys(member.accountDetails).length > 0
      ) {
        const details = AccountDetailSchema.parse({
          ...member.accountDetails,
          currencyCode: currencies[pool.currency],
          ...(pool.currency === "pounds" &&
          "sortCode" in member.accountDetails &&
          typeof member.accountDetails.sortCode === "string"
            ? { sortCode: member.accountDetails.sortCode.replace(/-/g, "") }
            : {}),
        });
        const accountHash = BankAccountUtils.generateAccountDetailHash(details);
        const existing = await db.collection("bank_accounts").find({ accountHash }, { session }).limit(2).toArray();
        if (existing.length > 1 || (existing[0] && !existing[0].user.equals(userId))) {
          throw new Error(`Bank account conflict for legacy user ${legacyUser}`);
        }
        bankAccount = existing[0]?._id;
        if (!bankAccount) {
          bankAccount = (
            await db.collection("bank_accounts").insertOne(
              {
                user: userId,
                accountDetail: details,
                accountHash,
                createdAt: pool.createdAt,
                updatedAt: pool.updatedAt,
              },
              { session }
            )
          ).insertedId;
        }
      } else {
        const accounts = await db
          .collection("bank_accounts")
          .find({ user: userId, "accountDetail.currencyCode": currencies[pool.currency] }, { session })
          .limit(2)
          .toArray();
        if (accounts.length > 1) throw new Error(`Multiple matching bank accounts for legacy user ${legacyUser}`);
        bankAccount = accounts[0]?._id;
      }
      if (pool.poolState !== "initiated" && !bankAccount) throw new Error(`Missing bank account for legacy user ${legacyUser}`);
      slots.push({ id: new Types.ObjectId(), legacyUser, memberId, userId, position: member.position, bankAccount });
    }
    const start = pool.poolStartDate;
    await db.collection("pools").insertOne(
      {
        _id: newPoolId,
        community: communityId,
        name: pool.name,
        description: pool.description,
        amount: poolAmount,
        currencyCode: currencies[pool.currency],
        noOfSlots: pool.maxNoOfUsers,
        paymentInterval: pool.paymentInterval,
        paymentMode,
        paymentDeadline: { value: deadlineValue, unit: deadlineUnit },
        ...(poolBankAccountId
          ? { poolAccountInfo: { accountType: AccountType.BankAccount, bankAccount: poolBankAccountId } }
          : {}),
        poolMembers: [...memberIds.entries()].map(([legacyId, member]) => ({
          member,
          role: legacyId === ownerId.toHexString() ? "owner" : "member",
        })),
        status: pool.poolState,
        ...(pool.poolState !== "initiated" ? { trustScoringEnabled: true } : {}),
        ...(start ? { startDate: start, endDate: scheduledDate(start, pool.paymentInterval, pool.maxNoOfUsers) } : {}),
        createdAt: pool.createdAt,
        updatedAt: pool.updatedAt,
      },
      { session }
    );

    for (const slot of slots) {
      const oldMember = pool.members.find((member) => member.position === slot.position);
      if (!oldMember) throw new Error("Missing legacy pool member");
      const contribution = contributions.find((item) => item.contributionNumber === slot.position);
      const plannedStartDate = start ? scheduledDate(start, pool.paymentInterval, slot.position - 1) : undefined;
      const plannedEndDate = start ? scheduledDate(start, pool.paymentInterval, slot.position) : undefined;
      const state =
        contribution?.status === "ongoing" ? "active" : contribution?.status === "completed" ? "completed" : "pending";
      await db.collection("pool_slots").insertOne(
        {
          _id: slot.id,
          pool: newPoolId,
          position: slot.position,
          slotOwner: {
            member: slot.memberId,
            status:
              oldMember.membershipStatus === "accepted"
                ? "approved"
                : oldMember.membershipStatus === "invited"
                  ? "pending"
                  : "rejected",
          },
          cycleState: { state, ...(state !== "pending" ? { startDate: plannedStartDate, endDate: plannedEndDate } : {}) },
          ...(plannedStartDate && plannedEndDate ? { plannedStartDate, plannedEndDate } : {}),
          ...(state !== "pending" && plannedStartDate ? { startDate: plannedStartDate } : {}),
          ...(slot.bankAccount ? { paymentInfo: { accountType: AccountType.BankAccount, bankAccount: slot.bankAccount } } : {}),
          createdAt: pool.createdAt,
          updatedAt: pool.updatedAt,
        },
        { session }
      );
    }

    const awardedTurns = new Map<string, number[]>();
    const missedTurns = new Map<string, number[]>();
    for (const contribution of contributions) {
      const receiver = slots.find((slot) => slot.position === contribution.contributionNumber);
      if (!receiver?.bankAccount || !start)
        throw new Error(`Missing receiver account or start date for contribution ${contribution._id}`);
      const dueDate = scheduledDate(start, pool.paymentInterval, contribution.contributionNumber);
      dueDate.setUTCDate(dueDate.getUTCDate() - deadlineValue * (deadlineUnit === "week" ? 7 : 1));
      for (const sender of slots.filter((slot) => slot.id !== receiver.id)) {
        if (!sender.bankAccount) throw new Error(`Missing sender account for position ${sender.position}`);
        const matching = payments.filter(
          (payment) => payment.contribution.equals(contribution._id) && payment.payer.toHexString() === sender.legacyUser
        );
        const approvedCents = matching
          .filter((payment) => payment.status === "approved")
          .reduce((sum, payment) => sum + Math.round(amount(payment.amount, "Payment amount") * 100), 0);
        const totalCents = matching.reduce((sum, payment) => sum + Math.round(amount(payment.amount, "Payment amount") * 100), 0);
        const invoiceCents = Math.round(poolAmount * 100);
        if (totalCents > invoiceCents)
          throw new Error(`Payments exceed invoice amount for contribution ${contribution._id} and position ${sender.position}`);
        if (contribution.status === "completed" && approvedCents !== invoiceCents) {
          throw new Error(`Completed contribution ${contribution._id} has unpaid invoices`);
        }
        const invoiceId = new Types.ObjectId();
        const transactionIds: Types.ObjectId[] = [];
        for (const payment of matching) {
          const transactionId = new Types.ObjectId();
          const photo = mediaFile(payment.photo);
          const proof = photo
            ? await migrateMediaAsset(
                db,
                session,
                photo,
                { entityName: "transaction", entityId: transactionId.toString(), useCase: "proof" },
                payment,
                communityId.toString()
              )
            : undefined;
          const completedAt = payment.status === "approved" ? payment.updatedAt : undefined;
          if (completedAt) transactionIds.push(transactionId);
          await db.collection("transactions").insertOne(
            {
              _id: transactionId,
              ref: generateUniqueRef("TXN"),
              invoice: invoiceId,
              fromBankAccount: sender.bankAccount,
              toBankAccount: receiver.bankAccount,
              amount: amount(payment.amount, "Payment amount"),
              currencyCode: currencies[pool.currency],
              status: completedAt ? "completed" : "pending_approval",
              submittedAt: payment.createdAt,
              ...(proof ? { proof } : {}),
              ...(completedAt ? { completedAt } : {}),
              createdAt: payment.createdAt,
              updatedAt: payment.updatedAt,
            },
            { session }
          );
          if (completedAt) {
            for (const [bankAccount, type] of [
              [sender.bankAccount, "outflow"],
              [receiver.bankAccount, "inflow"],
            ] as const) {
              await db.collection("bank_account_histories").insertOne(
                {
                  bankAccount,
                  transaction: transactionId,
                  type,
                  amount: amount(payment.amount, "Payment amount"),
                  currencyCode: currencies[pool.currency],
                  occurredAt: completedAt,
                  createdAt: payment.createdAt,
                  updatedAt: payment.updatedAt,
                },
                { session }
              );
            }
          }
        }
        const paid = approvedCents === invoiceCents;
        const approvedPayments = matching.filter((payment) => payment.status === "approved");
        if (paid) {
          const outcomes = approvedPayments.every((payment) => payment.createdAt <= dueDate) ? awardedTurns : missedTurns;
          const turns = outcomes.get(sender.id.toHexString()) ?? [];
          turns.push(contribution.contributionNumber);
          outcomes.set(sender.id.toHexString(), turns);
        }
        const paidAt = paid ? new Date(Math.max(...approvedPayments.map((payment) => payment.updatedAt.getTime()))) : undefined;
        await db.collection("invoices").insertOne(
          {
            _id: invoiceId,
            ref: generateUniqueRef("INV"),
            type: "pool",
            invoiceData: {
              pool: newPoolId,
              poolSlot: sender.id,
              turnNumber: contribution.contributionNumber,
              senderMember: sender.memberId,
              receiverMember: receiver.memberId,
            },
            sender: { accountType: AccountType.BankAccount, bankAccount: sender.bankAccount },
            receiver: { accountType: AccountType.BankAccount, bankAccount: receiver.bankAccount },
            amount: poolAmount,
            currencyCode: currencies[pool.currency],
            transactions: transactionIds,
            remittedAmount: approvedCents / 100,
            status: paid ? "paid" : approvedCents ? "partially_paid" : "pending",
            issuedAt: contribution.createdAt,
            dueDate,
            ...(paidAt ? { paidAt } : {}),
            createdAt: contribution.createdAt,
            updatedAt: contribution.updatedAt,
          },
          { session }
        );
      }
    }
    if (pool.poolState !== "initiated") {
      const points = calculatePoolPoints(poolAmount, currencies[pool.currency] as CurrencyCode, pool.maxNoOfUsers);
      for (const slot of slots) {
        const turns = awardedTurns.get(slot.id.toHexString()) ?? [];
        await db.collection("score_records").insertOne(
          {
            _id: slot.id,
            user: slot.userId,
            member: slot.memberId,
            pool: newPoolId,
            poolSlot: slot.id,
            currencyCode: currencies[pool.currency],
            baseCurrency: points.baseCurrency,
            exchangeRate: points.rate,
            weightPerContribution: Types.Decimal128.fromString(points.weight),
            totalAchievableScore: Types.Decimal128.fromString(points.achievable),
            totalTurns: pool.maxNoOfUsers,
            excludedTurn: slot.position,
            awardedTurns: turns,
            missedTurns: missedTurns.get(slot.id.toHexString()) ?? [],
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          { session }
        );
        await db.collection("trust_scores").updateOne(
          { user: slot.userId },
          {
            $inc: {
              totalAchievableScore: Types.Decimal128.fromString(points.achievable),
              totalEarnedScore: Types.Decimal128.fromString(new ScoreDecimal(points.weight).mul(turns.length).toFixed()),
            },
            $setOnInsert: { _id: slot.userId, createdAt: new Date() },
            $set: { updatedAt: new Date() },
          },
          { session, upsert: true }
        );
      }
    }
    await mappings.insertOne({ _id: poolMappingId, targetId: newPoolId }, { session });
    return {
      poolId: newPoolId.toHexString(),
      slots: slots.length,
      contributions: contributions.length,
      payments: payments.length,
    };
  });
}
