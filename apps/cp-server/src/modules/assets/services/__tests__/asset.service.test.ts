import { afterEach, describe, expect, it, vi } from "vitest";
import { AssetModel } from "../../db/asset.model";
import { AssetRepository } from "../../db/asset.repo";
import { CreateAssetInputSchema } from "../../zod/asset.zod";
import { AssetService } from "../asset.service";
import type { Ctx } from "@/lib/ctx/ctx.types";

const ctx: Ctx = { requestSource: "system" };
const usage = { entityName: "community", entityId: "community-id", useCase: "logo" };
const input = CreateAssetInputSchema.parse({
  category: "community",
  community: usage.entityId,
  provider: "cloudinary",
  resourceType: "image",
  filePath: "community/logo",
  fileName: "logo.png",
  url: "https://example.com/logo.png",
  fileSize: 20,
  mimeType: "image/png",
  meta: {
    asset_id: "cloudinary-id",
    public_id: "community/logo",
    resource_type: "image",
    secure_url: "https://example.com/logo.png",
    bytes: 20,
    version: 1,
  },
});

describe("AssetService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("records an upload using its provider identity without appending duplicate usages", async () => {
    const now = new Date();
    const { _id } = new AssetModel();
    const asset = { ...input, _id, usages: [usage], createdAt: now, updatedAt: now };
    const upsert = vi.spyOn(AssetModel.collection, "findOneAndUpdate").mockResolvedValue(asset);

    await expect(AssetService.recordUpload(ctx, { ...input, usages: [usage] })).resolves.toEqual({
      data: { ...input, id: String(_id), usages: [usage], createdAt: now.toISOString(), updatedAt: now.toISOString() },
      message: "Asset upload recorded",
    });
    expect(upsert).toHaveBeenCalledWith(
      { provider: "cloudinary", filePath: "community/logo", resourceType: "image" },
      expect.objectContaining({ $addToSet: { usages: { $each: [expect.objectContaining(usage)] } } }),
      expect.objectContaining({ upsert: true, returnDocument: "after" })
    );
  });

  it("refuses to delete a referenced asset or add an existing usage", async () => {
    vi.spyOn(AssetRepository, "getById").mockResolvedValue(new AssetModel({ ...input, usages: [usage] }));
    const remove = vi.spyOn(AssetRepository, "delete");
    const addUsage = vi.spyOn(AssetRepository, "addUsage");

    await expect(AssetService.deleteAsset(ctx, "asset-id")).rejects.toThrow("Asset is in use");
    await expect(AssetService.addUsage(ctx, "asset-id", usage)).rejects.toThrow("Asset usage already exists");
    expect(remove).not.toHaveBeenCalled();
    expect(addUsage).not.toHaveBeenCalled();
  });

  it("rejects duplicate usage tuples on creation", () => {
    expect(CreateAssetInputSchema.safeParse({ ...input, usages: [usage, usage] }).success).toBe(false);
  });
});
