import { parseSelectFromSchema } from "@packages/core/database";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IPCommunitySchema } from "../../zod/community.zod";
import { Community } from "../community.model";

describe("community active subscription virtual", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("community logo", () => {
    it("allows an absent logo but rejects an incomplete one", () => {
      expect(new Community({}).validateSync()).toBeUndefined();
      const community = new Community({ logo: { fileName: "logo.png", url: "https://example.com/logo.png" } });
      expect(Object.keys(community.validateSync()?.errors ?? {})).toContain("logo");
    });
  });

  it("defines an active subscription virtual", () => {
    expect(Community.schema.virtualpath("activeSubscription")).toBeDefined();
  });

  it("populates activeSubscription when it is included in the projection", async () => {
    vi.spyOn(Community.collection, "findOne").mockResolvedValue(null);

    const query = Community.findOne({}, parseSelectFromSchema(IPCommunitySchema));
    await query.exec();

    expect(query.getPopulatedPaths()).toEqual(["activeSubscription", "logo"]);
  });
});
