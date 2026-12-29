import { parseSelectFromSchema } from "@packages/core/database";
import { CurrencyCode } from "@packages/core/enums";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommunityInputSchema, CommunitySettingsSchema, IPCommunitySchema } from "../../zod/community.zod";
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

  describe("community supported currencies", () => {
    it("defaults supported currencies to NGN and preserves explicit settings", () => {
      const community = new Community({});
      expect(community.settings.supportedCurrencies).toEqual(["NGN"]);
      community.settings.supportedCurrencies = [CurrencyCode.NGN, CurrencyCode.USD];
      expect(community.validateSync()).toBeUndefined();
      expect(community.toJSON().settings.supportedCurrencies).toEqual(["NGN", "USD"]);
      expect(CommunitySettingsSchema.parse({ supportedCurrencies: ["NGN", "USD"] })).toEqual({
        supportedCurrencies: ["NGN", "USD"],
      });
      expect(
        CommunityInputSchema.safeParse({
          name: "Community",
          key: "community",
          description: "Description",
          visibility: "private",
          settings: { supportedCurrencies: ["NGN", "USD"] },
        }).success
      ).toBe(true);
    });

    it.each([{ supportedCurrencies: [] }, { supportedCurrencies: ["NGN", "NGN"] }, { supportedCurrencies: ["INVALID"] }])(
      "rejects invalid settings $supportedCurrencies",
      (settings) => {
        expect(
          CommunityInputSchema.safeParse({
            name: "Community",
            key: "community",
            description: "Description",
            visibility: "private",
            settings,
          }).success
        ).toBe(false);
      }
    );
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
