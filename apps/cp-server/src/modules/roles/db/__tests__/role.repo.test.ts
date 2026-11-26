import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRoleSchema } from "../role";
import { RoleRepository } from "../role.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

vi.mock("../role");

const session = { id: "s" };
const ctx = { requestSource: "system", session } as unknown as Ctx;
const projection = { id: 1, name: 1, description: 1, key: 1, permissions: 1, type: 1 };

const makeFind = (result: unknown) => {
  const chain: Record<string, unknown> = {};
  ["select", "skip", "limit", "sort"].forEach((k) => (chain[k] = vi.fn(() => chain)));
  chain.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
  return chain as Record<string, ReturnType<typeof vi.fn>>;
};

describe("RoleRepository", () => {
  const save = vi.fn(async () => "saved");
  const Role = Object.assign(
    vi.fn(function (this: unknown) {
      return { save };
    }),
    {
      find: vi.fn(),
      findOne: vi.fn(async () => "one"),
      findById: vi.fn(async () => "byId"),
      findByIdAndUpdate: vi.fn(async () => "updated"),
      findByIdAndDelete: vi.fn(async () => "deleted"),
      countDocuments: vi.fn(async () => 4),
    }
  );

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRoleSchema).mockReturnValue(Role as never);
  });

  it("creates, reads, updates and deletes with the session", async () => {
    await expect(RoleRepository.create(ctx, { name: "n" } as never)).resolves.toBe("saved");
    expect(save).toHaveBeenCalledWith({ session });
    await expect(RoleRepository.getByKey(ctx, "k")).resolves.toBe("one");
    expect(Role.findOne).toHaveBeenCalledWith({ key: "k" }, {}, { session });
    await expect(RoleRepository.getById(ctx, "i")).resolves.toBe("byId");
    await expect(RoleRepository.update(ctx, "i", { name: "n" } as never)).resolves.toBe("updated");
    expect(Role.findByIdAndUpdate).toHaveBeenCalledWith("i", { name: "n" }, { new: true, session });
    await expect(RoleRepository.delete(ctx, "i")).resolves.toBe("deleted");
    expect(Role.findByIdAndDelete).toHaveBeenCalledWith("i", { session });
  });

  it("finds default roles hiding timestamps", async () => {
    const chain = makeFind(["d"]);
    Role.find.mockReturnValueOnce(chain);
    await expect(RoleRepository.getDefaultRoles(ctx)).resolves.toEqual(["d"]);
    expect(Role.find).toHaveBeenCalledWith({ type: "default" }, {}, { session });
    expect(chain.select).toHaveBeenCalledWith(projection);
  });

  it("finds roles by ids", async () => {
    const chain = makeFind(["a"]);
    Role.find.mockReturnValueOnce(chain);
    await expect(RoleRepository.getByIds(ctx, ["a", "b"])).resolves.toEqual(["a"]);
    expect(Role.find.mock.calls[0][0]).toEqual({ _id: { $in: ["a", "b"] } });
    expect(chain.select).toHaveBeenCalledWith(projection);
  });

  it("counts all roles in the current database session", async () => {
    await expect(RoleRepository.countAll(ctx)).resolves.toBe(4);
    expect(Role.countDocuments).toHaveBeenCalledWith({}, { session });
  });

  it("builds search, type, pagination and sort for getAll", async () => {
    const chain = makeFind(["r"]);
    Role.find.mockReturnValueOnce(chain);

    const res = await RoleRepository.getAll(ctx, {
      search: "q",
      type: "custom",
      page: 2,
      limit: 5,
      sortKey: "name",
      sortDir: "asc",
    });

    expect(res).toEqual({ data: ["r"], count: 4, page: 2, limit: 5 });
    expect(Role.find.mock.calls[0][0]).toEqual({ $text: { $search: "q" }, type: "custom" });
    expect(chain.select).toHaveBeenCalledWith(projection);
    expect(chain.skip).toHaveBeenCalledWith(5);
    expect(chain.sort).toHaveBeenCalledWith({ name: 1 });
  });

  it("uses an empty filter and defaults when no query is given", async () => {
    Role.find.mockReturnValueOnce(makeFind([]));
    const res = await RoleRepository.getAll(ctx, {});
    expect(Role.find.mock.calls[0][0]).toEqual({});
    expect(res).toMatchObject({ page: 1, limit: 10 });
  });
});
