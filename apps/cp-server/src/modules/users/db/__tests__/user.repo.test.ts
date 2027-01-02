import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRepo } from "../user.repo";
import type { Ctx } from "@/lib/ctx/ctx.types";

const { User } = vi.hoisted(() => ({
  User: {
    findOneAndDelete: vi.fn(async () => "deleted"),
  },
}));

vi.mock("../user.model", () => ({ User }));

const session = { id: "session-id" };
const ctx = { requestSource: "system", session } as unknown as Ctx;

describe("UserRepo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes only users with unverified email addresses in the active session", async () => {
    await expect(UserRepo.deleteUnverified(ctx, "user-id")).resolves.toBe("deleted");
    expect(User.findOneAndDelete).toHaveBeenCalledWith({ _id: "user-id", "email.isVerified": false }, { session });
  });
});
