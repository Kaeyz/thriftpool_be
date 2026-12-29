import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const query = {
    select: vi.fn(),
    sort: vi.fn(),
    skip: vi.fn(),
    limit: vi.fn(),
    then: (resolve: (value: unknown[]) => void) => resolve([]),
  };
  query.select.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  query.skip.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  return { query, find: vi.fn(() => query), countDocuments: vi.fn(), findOneAndUpdate: vi.fn() };
});

vi.mock("../../models/invoice.model", () => ({
  Invoice: {
    find: mocks.find,
    countDocuments: mocks.countDocuments,
    findOneAndUpdate: mocks.findOneAndUpdate,
  },
}));

import { InvoiceRepo } from "../invoice.repo";

describe("invoice repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.countDocuments.mockResolvedValue(0);
  });

  it("intersects requested pool with scoped pool IDs and filters nested member and turn", async () => {
    await InvoiceRepo.getAll(
      {} as never,
      { page: 1, limit: 10, poolId: "pool-2", poolIds: ["pool-1"], memberId: "member-1", turnNumber: 2 },
      { paginate: false }
    );
    expect(mocks.find).toHaveBeenCalledWith(
      {
        "invoiceData.pool": { $in: [] },
        "invoiceData.turnNumber": 2,
        $or: [{ "invoiceData.senderMember": { $in: ["member-1"] } }, { "invoiceData.receiverMember": { $in: ["member-1"] } }],
      },
      null,
      expect.anything()
    );
    expect(mocks.query.limit).not.toHaveBeenCalled();
  });

  it("keeps an empty member scope restrictive", async () => {
    await InvoiceRepo.getAll({} as never, { page: 1, limit: 10, memberIds: [] });
    expect(mocks.find).toHaveBeenCalledWith(
      { $or: [{ "invoiceData.senderMember": { $in: [] } }, { "invoiceData.receiverMember": { $in: [] } }] },
      null,
      expect.anything()
    );
  });

  it("upserts pool invoices by nested slot and turn", async () => {
    const invoiceData = { pool: "pool-1", poolSlot: "slot-1", turnNumber: 3, senderMember: "a", receiverMember: "b" };
    mocks.findOneAndUpdate.mockResolvedValue(null);
    await InvoiceRepo.createForPoolSlotTurn({} as never, { type: "pool", invoiceData } as never);
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      { type: "pool", "invoiceData.poolSlot": "slot-1", "invoiceData.turnNumber": 3 },
      { $setOnInsert: expect.objectContaining({ type: "pool", invoiceData }) },
      expect.objectContaining({ upsert: true })
    );
  });
});
